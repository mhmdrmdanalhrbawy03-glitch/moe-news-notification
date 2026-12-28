import { fetchLiveNews } from '../lib/newsCore.ts';

interface VercelReq {
  headers: Record<string, string | string[] | undefined>;
}
interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  send: (body: string) => void;
}

function getHeader(headers: VercelReq['headers'], key: string): string {
  const val = headers[key];
  return (Array.isArray(val) ? val[0] : val || '').split(',')[0].trim();
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const proto = getHeader(req.headers, 'x-forwarded-proto') || 'https';
  const host =
    getHeader(req.headers, 'x-forwarded-host') ||
    getHeader(req.headers, 'host') ||
    'moe-news-notification.vercel.app';
  const origin = `${proto}://${host}`;

  const result = await fetchLiveNews(false, true);
  const nowIso = new Date().toISOString();

  const urls: string[] = [
    `<url><loc>${escapeXml(origin)}/</loc><lastmod>${nowIso}</lastmod><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
  ];

  for (const art of result.data.slice(0, 200)) {
    const lastMod = (() => {
      const d = new Date(art.pubDate);
      return Number.isNaN(d.getTime()) ? nowIso : d.toISOString();
    })();
    urls.push(
      `<url><loc>${escapeXml(`${origin}/news/${encodeURIComponent(art.id)}`)}</loc><lastmod>${lastMod}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`,
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=1800');
  res.status(200).send(xml);
}
