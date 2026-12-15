import { defineConfig } from 'astro/config';
import { assertPublicReady } from './scripts/publication.mjs';

if (process.env.SITE_MODE === 'public') assertPublicReady();

export default defineConfig({
  site: 'https://cemkumral.com',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  server: { host: '127.0.0.1', port: 4321 },
  vite: {
    define: { 'import.meta.env.SITE_MODE': JSON.stringify(process.env.SITE_MODE ?? 'private') },
    server: { strictPort: true },
    preview: { strictPort: true },
  },
});
