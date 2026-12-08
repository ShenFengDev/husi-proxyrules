import { config, rawBase, upstreamBase, createPreset, save, jsonText } from './common.mjs';

await save('husi/husi_backup_proxyrules.json', jsonText(createPreset(`${rawBase}/sing-box`)));
await save('husi/husi_backup_proxyrules_upstream.json', jsonText(createPreset(upstreamBase)));
await save('subscriptions.txt', config.rules.map(r => `${rawBase}/sing-box/${r.file}`).join('\n') + '\n');
await save('upstream-subscriptions.txt', config.rules.map(r => `${upstreamBase}/${r.file}`).join('\n') + '\n');
const manifest = {
  repository: config.repository,
  husi: config.husiVersion,
  preset: `${rawBase}/husi/husi_backup_proxyrules.json`,
  resources: config.rules.map(r => ({
    name: r.file, url: `${rawBase}/sing-box/${r.file}`,
    upstream: `${upstreamBase}/${r.file}`,
    field: r.field, expression: `set${r.field === 'domains' ? '+dns' : '-dns'}:${r.file.slice(0, -4)}`,
    action: r.action, ...(r.outbound === undefined ? {} : { outbound: r.outbound }),
  })),
};
await save('manifest.json', jsonText(manifest));
console.log(`Generated 2 Husi v3 presets and ${config.rules.length} resource subscriptions.`);
