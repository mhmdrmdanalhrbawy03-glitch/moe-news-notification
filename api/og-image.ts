import { isAllowedOgImageUrl } from '../lib/newsCore.ts';

interface VercelReq {
  query?: Record<string, string | string[] | undefined>;
}
interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  send: (body: Buffer | string) => void;
  end: () => void;
}

const REFERER_BY_HOST: Record<string, string> = {
  'dostor.org': 'https://www.dostor.org/',
  'gemini.media': 'https://www.masrawy.com/',
  'masrawy.com': 'https://www.masrawy.com/',
  'youm7.com': 'https://www.youm7.com/',
  'elbalad.news': 'https://www.elbalad.news/',
  'cairo24.com': 'https://www.cairo24.com/',
  'kashqol.com': 'https://www.kashqol.com/',
  'vetogate.com': 'https://www.vetogate.com/',
  'alsbbora.info': 'https://www.alsbbora.info/',
};

function getRefererForUrl(rawUrl: string): string {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    for (const [suffix, ref] of Object.entries(REFERER_BY_HOST)) {
      if (host === suffix || host.endsWith('.' + suffix)) return ref;
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const raw = req.query?.url;
  const targetUrl = (Array.isArray(raw) ? raw[0] : raw || '').trim();

  if (!targetUrl || !isAllowedOgImageUrl(targetUrl)) {
    res.status(400).send('Invalid image URL');
    return;
  }

  try {
    const referer = getRefererForUrl(targetUrl);
    const upstream = await fetch(targetUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        ...(referer ? { Referer: referer } : {}),
      },
    });

    const contentType = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !contentType.startsWith('image/')) {
      res.setHeader('Location', '/images/egypt_ministry_editorial_1798095424579.jpg');
      res.status(302).end();
      return;
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType.split(';')[0]);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    res.status(200).send(buffer);
  } catch {
    res.setHeader('Location', '/images/egypt_ministry_editorial_1798095424579.jpg');
    res.status(302).end();
  }
}
