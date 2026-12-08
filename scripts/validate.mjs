import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { config, root, rawBase, upstreamBase, createPreset, checkSrs, fetchBytes } from './common.mjs';
const read = path => readFile(resolve(root, path));
const json = async path => JSON.parse((await read(path)).toString());
const status = await json('sync-status.json');
assert.equal(config.rules.length, 7);
assert.equal(new Set(config.rules.map(r => r.file)).size, 7);
for (const [file, base] of [
  ['husi/husi_backup_proxyrules.json', `${rawBase}/sing-box`],
  ['husi/husi_backup_proxyrules_upstream.json', upstreamBase],
]) {
  const preset = await json(file);
  assert.deepEqual(preset, createPreset(base), `${file}: regenerate to match config`);
  assert.equal(preset.version, 3);
  assert.equal(preset.rules.length, 10);
  assert.equal(preset.assets.length, 7);
  for (const key of ['profiles', 'groups', 'settings']) assert.ok(!(key in preset));
  assert.deepEqual(preset.rules.slice(0, 2).map(r => r.action), ['sniff', 'hijack-dns']);
  const last = preset.rules.at(-1);
  assert.equal(last.outbound, 0);
  assert.equal(last.action, 'route');
  assert.ok(!last.domains && !last.ip);
  for (const rule of preset.rules) {
    assert.equal(rule.enabled, true);
    const expression = rule.domains || rule.ip;
    if (!expression) continue;
    const name = `${expression.split(':')[1]}.srs`;
    assert.ok(preset.assets.some(a => a.name === name));
    assert.ok(rule.domains ? expression.startsWith('set+dns:') : expression.startsWith('set-dns:'));
  }
  const index = tag => preset.rules.findIndex(r => (r.domains || r.ip || '').endsWith(`:${tag}`));
  assert.ok(index('no_cn_domain') < index('direct_domain'));
  assert.ok(index('no_cn_domain') < index('direct_ip'));
  assert.ok(index('reject_domain') < index('no_cn_domain'));
  assert.ok(index('private_ip') < index('no_cn_domain'));
  assert.deepEqual(preset.rules.map(r => r.userOrder), Array.from({ length: 10 }, (_, i) => i + 1));
  for (const asset of preset.assets) {
    assert.equal(asset.autoUpdateDelay, 1440);
    assert.ok(asset.name.endsWith('.srs'));
    assert.ok(asset.url.startsWith('https://raw.githubusercontent.com/'));
  }
}
for (const { file } of config.rules) {
  const buffer = await read(`sing-box/${file}`);
  checkSrs(buffer, file);
  const decompressed = inflateSync(buffer.subarray(4), { maxOutputLength: 64 * 1024 * 1024 });
  assert.ok(decompressed.length > 0, `${file}: empty compressed rule body`);
  const meta = status.files.find(f => f.file === file);
  assert.ok(meta);
  assert.equal(meta.bytes, buffer.length);
  assert.equal(meta.sha256, createHash('sha256').update(buffer).digest('hex'));
  assert.ok(meta.source.includes(status.upstreamCommit));
  if (process.argv.includes('--remote')) {
    const remote = await fetchBytes(`${rawBase}/sing-box/${file}`);
    assert.equal(createHash('sha256').update(remote).digest('hex'), meta.sha256);
  }
}
for (const name of ['subscriptions.txt', 'upstream-subscriptions.txt']) {
  assert.equal((await read(name)).toString().trim().split('\n').length, 7);
}
if (process.argv.includes('--remote')) {
  const remote = JSON.parse((await fetchBytes(`${rawBase}/husi/husi_backup_proxyrules.json`)).toString());
  assert.deepEqual(remote, await json('husi/husi_backup_proxyrules.json'));
}
console.log('PASS: two Husi v3 presets, 7 SRS headers/zlib streams/SHA-256 hashes, references, DNS fields, order, subscription lists' + (process.argv.includes('--remote') ? ', public raw URLs.' : '.'));
