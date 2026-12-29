import { defineConfig } from 'astro/config';
export default defineConfig({ site: process.env.SITE_ORIGIN || 'https://sahillab.com', base: process.env.BASE_PATH || '/proof-gravity', trailingSlash: 'always', build: { format: 'directory', inlineStylesheets: 'never' }, devToolbar: { enabled: false }, vite: { build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2500 }, worker: { format: 'es' } } });
