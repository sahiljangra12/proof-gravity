import type { APIRoute } from 'astro';
import { TOOLS } from '../data/nav';
import { LIBRARY } from '../data/library';
export const GET: APIRoute = ({ site }) => { const b = import.meta.env.BASE_URL.replace(/\/?$/, '/'); return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...TOOLS.map(t => t.path), ...LIBRARY.map(a => `library/${a.slug}/`)].map(p => `<url><loc>${new URL(b + p, site).href}</loc></url>`).join('')}</urlset>\n`, { headers: { 'content-type': 'application/xml' } }); };
