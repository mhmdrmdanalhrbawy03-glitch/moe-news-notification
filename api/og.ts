import fs from 'fs';
import path from 'path';
import {
  findArticleById,
  injectOpenGraphTags,
  resolveAbsoluteImage,
} from '../lib/newsCore.ts';

interface VercelReq {
  query?: Record<string, string | string[] | undefined>;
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

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  const proto = getHeader(req.headers, 'x-forwarded-proto') || 'https';
  const host = getHeader(req.headers, 'x-forwarded-host') || getHeader(req.headers, 'host') || 'moe-news-notification.vercel.app';
  const origin = `${proto}://${host}`;

  let baseHtml = '';
  try {
    const localDist = path.join(process.cwd(), 'dist', 'index.html');
    if (fs.existsSync(localDist)) {
      baseHtml = fs.readFileSync(localDist, 'utf-8');
    } else {
      const resp = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(4000) });
      if (resp.ok) baseHtml = await resp.text();
    }
  } catch {
    // Fallback minimal shell if index fetch fails
  }

  if (!baseHtml) {
    baseHtml = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>أخبار التعليم</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>';
  }

  const rawId = req.query?.id;
  const articleId = (Array.isArray(rawId) ? rawId[0] : rawId || '').trim();
  const article = articleId ? await findArticleById(articleId) : null;

  if (!article) {
    res.status(200).send(baseHtml);
    return;
  }

  const ogHtml = injectOpenGraphTags(baseHtml, {
    title: `${article.title} | أخبار التعليم`,
    description: article.excerpt || `اقرأ التفاصيل الكاملة داخل موقع أخبار التعليم — المصدر: ${article.source}`,
    image: resolveAbsoluteImage(article.image, origin),
    url: `${origin}/news/${encodeURIComponent(article.id)}`,
    siteName: 'أخبار التعليم',
  });

  res.status(200).send(ogHtml);
}
