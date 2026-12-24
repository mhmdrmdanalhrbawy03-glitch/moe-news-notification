import { getMarketPulse } from '../lib/marketPulse.ts';

interface VercelReq {
  query?: Record<string, string | string[] | undefined>;
}
interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'public, max-age=180, s-maxage=300');
  const rawCity = req.query?.city;
  const city = (Array.isArray(rawCity) ? rawCity[0] : rawCity || 'cairo').trim().toLowerCase();
  const payload = await getMarketPulse(city);
  res.status(200).json(payload);
}
