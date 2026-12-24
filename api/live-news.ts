import { fetchLiveNews } from '../lib/newsCore.ts';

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
  const refresh = req.query?.refresh === '1';
  const result = await fetchLiveNews(refresh, true);
  res.status(200).json({
    articles: result.data,
    fetchedAt: new Date(result.fetchedAt).toISOString(),
    origin: result.origin,
    count: result.data.length,
  });
}
