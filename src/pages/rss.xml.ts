import type { APIRoute } from 'astro';
import { writing } from '../lib/content';
import site from '../data/site.json';

function escape(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export const GET: APIRoute = async ({ site: base }) => {
  const posts = (await writing()).filter(({ data }) => !data.draft);
  const items = posts.map(({ data, collection, id }) => {
    const url = escape(new URL(`/${collection}/${id}/`, base).href);
    return `<item>
      <title>${escape(data.title)}</title>
      <link>${url}</link><guid>${url}</guid>
      <description>${escape(data.description)}</description>
      ${data.date ? `<pubDate>${data.date.toUTCString()}</pubDate>` : ''}
    </item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
    <title>${escape(site.name)}</title><link>${base}</link>
    <description>${escape(site.description)}</description>
    ${items.join('\n')}
    </channel></rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
