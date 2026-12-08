import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { config, root, save, jsonText, fetchBytes, fetchGithubJson, checkSrs } from './common.mjs';

// Pin all seven downloads to ONE upstream commit to avoid mixing two releases.
const commit = await fetchGithubJson(`repos/${config.upstream}/commits/${config.upstreamBranch}`);
const sha = commit.sha;
if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid upstream commit SHA');
const files = await Promise.all(config.rules.map(async ({ file }) => {
  const source = `https://raw.githubusercontent.com/${config.upstream}/${sha}/sing-box/${file}`;
  let body;
  try {
    body = await fetchBytes(source);
  } catch {
    const entry = await fetchGithubJson(`repos/${config.upstream}/contents/sing-box/${file}?ref=${sha}`);
    if (entry.encoding === 'base64' && entry.content) body = Buffer.from(entry.content, 'base64');
    else {
      const blob = await fetchGithubJson(`repos/${config.upstream}/git/blobs/${entry.sha}`);
      if (blob.encoding !== 'base64') throw new Error(`${file}: unexpected Git blob encoding`);
      body = Buffer.from(blob.content, 'base64');
    }
  }
  const srsVersion = checkSrs(body, file);
  const decompressed = inflateSync(body.subarray(4), { maxOutputLength: 64 * 1024 * 1024 });
  if (!decompressed.length) throw new Error(`${file}: empty compressed rule body`);
  const sha256 = createHash('sha256').update(body).digest('hex');
  console.log(`${file}: ${body.length} bytes; SRS v${srsVersion}; ${sha256}`);
  return { file, body, bytes: body.length, srsVersion, sha256, source };
}));
// No local file is changed unless ALL network responses have passed validation.
let previous;
try { previous = JSON.parse(await readFile(resolve(root, 'sync-status.json'), 'utf8')); } catch {}
const unchanged = previous?.upstreamCommit === sha && files.every(f =>
  previous.files?.some(p => p.file === f.file && p.sha256 === f.sha256));
for (const f of files) await save(`sing-box/${f.file}`, f.body);
const status = {
  upstream: `https://github.com/${config.upstream}`,
  upstreamBranch: config.upstreamBranch,
  upstreamCommit: sha,
  syncedAt: unchanged ? previous.syncedAt : new Date().toISOString(),
  files: files.map(({ body, ...metadata }) => metadata),
};
await save('sync-status.json', jsonText(status));
console.log(`Synced ${files.length} validated SRS files from ${sha}.`);
