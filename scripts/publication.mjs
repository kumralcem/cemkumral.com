import { readFileSync } from 'node:fs';

export function assertPublicReady() {
  const site = JSON.parse(readFileSync(new URL('../src/data/site.json', import.meta.url), 'utf8'));
  const pending = Object.entries(site.launchChecklist).filter(([, approved]) => approved !== true);
  if (pending.length) {
    throw new Error(`Public build blocked. Review these launch items first: ${pending.map(([item]) => item).join(', ')}. Use npm run build for the private draft.`);
  }
}
