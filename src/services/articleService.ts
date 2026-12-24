import { ExtractedArticle } from '../types';

const memCache = new Map<string, ExtractedArticle>();
const LS_PREFIX = 'moe-art-cache-v2:';

function readLocalCache(url: string): ExtractedArticle | null {
  try {
    const raw = localStorage.getItem(LS_PREFIX + url);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExtractedArticle;
    if (!parsed || typeof parsed.body !== 'string') return null;
    const ageMs = Date.now() - new Date(parsed.fetchedAt || 0).getTime();
    if (ageMs > 6 * 60 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(url: string, data: ExtractedArticle): void {
  if (!data.fullAvailable) return;
  try {
    localStorage.setItem(LS_PREFIX + url, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchFullArticle(url: string): Promise<ExtractedArticle | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;

  const fromMem = memCache.get(url);
  if (fromMem) return fromMem;

  const fromLocal = readLocalCache(url);
  if (fromLocal && fromLocal.fullAvailable) {
    memCache.set(url, fromLocal);
    return fromLocal;
  }

  try {
    const resp = await fetch(`/api/article?url=${encodeURIComponent(url)}`);
    if (!resp.ok) return null;
    const data = (await resp.json()) as ExtractedArticle;
    if (data && typeof data.url === 'string') {
      if (data.fullAvailable) {
        memCache.set(url, data);
        writeLocalCache(url, data);
      }
      return data;
    }
    return null;
  } catch {
    return null;
  }
}
