import { extractFullArticle, isAllowedArticleUrl } from '../lib/newsCore.ts';

interface VercelReq {
  query?: Record<string, string | string[] | undefined>;
}
interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const rawParam = req.query?.url;
  const rawUrl = (Array.isArray(rawParam) ? rawParam[0] : rawParam || '').trim();
  if (!rawUrl || !isAllowedArticleUrl(rawUrl)) {
    res.status(400).json({ error: 'رابط المقال غير مسموح به أو غير صالح' });
    return;
  }
  const extracted = await extractFullArticle(rawUrl);
  res.status(200).json(extracted);
}
