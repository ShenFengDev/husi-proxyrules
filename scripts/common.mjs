import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const config = JSON.parse(await readFile(resolve(root, 'config.json'), 'utf8'));
export const rawBase = `https://raw.githubusercontent.com/${config.repository}/${config.branch}`;
export const upstreamBase = `https://raw.githubusercontent.com/${config.upstream}/${config.upstreamBranch}/sing-box`;
export const jsonText = value => `${JSON.stringify(value, null, 2)}\n`;
export async function save(path, data) {
  const dest = resolve(root, path);
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, data);
}
export function createPreset(base) {
  const rules = [
    { name: '流量探测', action: 'sniff' },
    { name: 'DNS 劫持', action: 'hijack-dns', protocol: ['dns'] },
    ...config.rules.map(({ name, file, field, action, outbound }) => ({
      name, action,
      [field]: `set${field === 'domains' ? '+dns' : '-dns'}:${file.slice(0, -4)}`,
      ...(outbound === undefined ? {} : { outbound }),
    })),
    { name: '其余流量代理（兜底）', action: 'route', outbound: 0 },
  ].map((rule, i) => ({ ...rule, userOrder: i + 1, enabled: true }));
  const assets = config.rules.map(({ file }) => ({
    name: file, url: `${base}/${file}`, autoUpdateDelay: config.autoUpdateMinutes,
  }));
  return { version: 3, rules, assets };
}
export function checkSrs(buffer, label) {
  if (buffer.length < 8 || !buffer.subarray(0, 3).equals(Buffer.from('SRS'))) {
    throw new Error(`${label}: invalid SRS magic or truncated body`);
  }
  const version = buffer[3];
  if (version < 1 || version > 4) throw new Error(`${label}: unsupported SRS version ${version}`);
  return version;
}
export async function fetchBytes(url, { api = false } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const headers = { 'User-Agent': 'husi-proxyrules-sync' };
      if (api) {
        headers.Accept = 'application/vnd.github+json';
        if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
      }
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === 2) throw new Error(`Fetch failed: ${url}: ${error.message}`);
    }
  }
}
export async function fetchGithubJson(path) {
  return JSON.parse((await fetchBytes(`https://api.github.com/${path}`, { api: true })).toString());
}
