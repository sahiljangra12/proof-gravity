import { defineConfig } from 'astro/config';
import siteIndex from './src/family/site-index.mjs';
export default defineConfig({ integrations: [siteIndex()], site: process.env.SITE_ORIGIN || 'https://sahillab.com', base: process.env.BASE_PATH || '/proof-gravity', trailingSlash: 'always', build: { format: 'directory', inlineStylesheets: 'never' }, devToolbar: { enabled: false }, vite: { build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2500 }, worker: { format: 'es' } } });
