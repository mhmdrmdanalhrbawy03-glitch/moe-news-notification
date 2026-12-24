import { findArticleById } from '../../lib/newsCore.ts';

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
  const rawId = req.query?.id;
  const articleId = (Array.isArray(rawId) ? rawId[0] : rawId || '').trim();
  const article = await findArticleById(articleId);
  if (!article) {
    res.status(404).json({ error: 'الخبر غير موجود' });
    return;
  }
  res.status(200).json({ article });
}
