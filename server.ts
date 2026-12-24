import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REPO_NEWS_URL = 'https://raw.githubusercontent.com/alherbawy550-a11y/moe-news/main/news.json';
const CACHE_TTL_MS = 5 * 60 * 1000;

const BING_QUERIES = [
  'وزارة التربية والتعليم مصر',
  'وزير التربية والتعليم مصر',
  'الثانوية العامة البكالوريا مصر',
  'امتحانات نصف العام مصر',
  'مسابقة المعلمين وزارة التعليم',
];

const EG_SOURCES = [
  'المصري اليوم', 'اليوم السابع', 'صدى البلد', 'الوطن', 'القاهرة 24', 'مصراوي', 'مبتدا',
  'الشروق', 'الوفد', 'الدستور', 'أخبار اليوم', 'تحيا مصر', 'فيتو', 'كشكول', 'السبورة',
  'صوت الأمة', 'الهيئة الوطنية للإعلام',
];

const EG_DOMAINS = [
  'youm7.com', 'almasryalyoum.com', 'elbalad.news', 'elwatannews.com', 'cairo24.com',
  'masrawy.com', 'mobtada.com', 'shorouknews.com', 'alwafd.news', 'dostor.org',
  'akhbarelyom.com', 'tahiamasr.com', 'vetogate.com', 'soutalomma.com', 'maspero.eg',
  'egypttelegraph.com',
];

interface RawRepoItem {
  title?: string;
  source?: string;
  link?: string;
  excerpt?: string;
  pub?: string;
  image?: string;
}

export interface NormalizedArticle {
  id: string;
  title: string;
  source: string;
  category: string;
  link: string;
  excerpt: string;
  image: string;
  pubDate: string;
  isCustom: boolean;
}

const CATS: Array<[string, string[]]> = [
  ['امتحانات', ['امتحان', 'امتحانات', 'نتيجة', 'نتائج', 'جدول', 'لجان', 'تصحيح', 'الفرصة الثانية', 'درجات']],
  ['المعلمون والوظائف', ['معلم', 'معلمين', 'المعلمين', 'مسابقة', 'تعيين', 'وظائف', 'تثبيت', 'مساعد', 'كادر', 'الأزهر']],
  ['البكالوريا والثانوية', ['بكالوريا', 'الثانوية', 'ثانوي', 'ثانوى', 'الإعدادية', 'اعدادية', 'الشهادة']],
  ['مدارس ومصروفات', ['مدارس', 'مدرسة', 'مصروفات', 'خاصة', 'دولية', 'رياض أطفال', 'كتب', 'أنشطة']],
  ['قرارات وبيانات', ['قرار', 'قرارات', 'بيان', 'تعليمات', 'وزير', 'الوزارة']],
  ['أنشطة وفعاليات', ['فعاليات', 'احتفالية', 'ملتقى', 'تكريم', 'معرض', 'مسابقة أوائل', 'يوم']],
];

const NON_EG = /قطر|السعودية|الكويت|الإمارات|الأردن|عمان|البحرين|تونس|الجزائر|المغرب|ليبيا|العراق|اليمن|لبنان/;
const BLOCK = /جريم|قتل|اعتداء|حادث|وفاة|وفيات|مصرع|ضبط|حبس|تحرش|جثة|انتحار|مشاجر|سرق|جنايات|محكمة/;

function categorize(title: string): string {
  for (const [name, keys] of CATS) {
    if (keys.some((k) => title.includes(k))) return name;
  }
  return 'أخبار الوزارة';
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

function normalizeImage(url: string): string {
  if (!url) return '';
  let clean = url.trim().replace(/^http:\/\//i, 'https://');
  if (clean.includes('bing.com/th')) {
    clean = clean.replace(/&(w|h|c|rs|qlt)=\d+/g, '') + '&w=1200&h=675&c=7&rs=1';
  }
  return clean;
}

function isEgyptianSource(source: string, link: string): boolean {
  const lower = link.toLowerCase();
  return (
    EG_SOURCES.some((s) => source.includes(s)) ||
    EG_DOMAINS.some((d) => lower.includes(d))
  );
}

async function fetchBingRssItems(): Promise<RawRepoItem[]> {
  const results: RawRepoItem[] = [];
  await Promise.allSettled(
    BING_QUERIES.map(async (q) => {
      const url = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=RSS&setlang=ar&cc=EG&qft=sortbydate%3d%221%22`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; EducationNewsBot/1.0)',
          },
        });
        clearTimeout(timer);
        if (!resp.ok) return;
        const xml = await resp.text();
        const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
        for (const it of items) {
          const title = decodeHtml((it.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').trim());
          const source = decodeHtml((it.match(/<News:Source>([\s\S]*?)<\/News:Source>/)?.[1] || '').trim());
          const rawLink = decodeHtml((it.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '').trim());
          const realMatch = rawLink.match(/[?&]url=([^&]+)/);
          const link = realMatch ? decodeURIComponent(realMatch[1]) : rawLink;
          const excerpt = decodeHtml((it.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '').trim());
          const pub = (it.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '').trim();
          const image = decodeHtml((it.match(/<News:Image>([\s\S]*?)<\/News:Image>/)?.[1] || '').trim());
          if (!title || !link) continue;
          if (!isEgyptianSource(source, link)) continue;
          results.push({ title, source, link, excerpt, pub, image });
        }
      } catch {
        clearTimeout(timer);
      }
    }),
  );
  return results;
}

function normalizeList(rows: RawRepoItem[]): NormalizedArticle[] {
  const seen = new Set<string>();
  const out: NormalizedArticle[] = [];

  for (const r of rows) {
    const title = (r.title || '').trim();
    const link = (r.link || '').trim();
    if (!title || !link) continue;
    if (BLOCK.test(title)) continue;
    if (NON_EG.test(title) && !/مصر|القاهرة|الجيزة|الإسكندرية|الأزهر/.test(title)) continue;

    const dedupeKey = title.replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 48);
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const id = 'rss-' + crypto.createHash('sha1').update(link).digest('hex').slice(0, 14);
    let pubDate = new Date().toISOString();
    if (r.pub) {
      const parsed = new Date(r.pub);
      if (!Number.isNaN(parsed.getTime())) pubDate = parsed.toISOString();
    }

    out.push({
      id,
      title,
      source: (r.source || 'أخبار التعليم').trim(),
      category: categorize(title),
      link,
      excerpt: (r.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 260),
      image: normalizeImage(r.image || ''),
      pubDate,
      isCustom: false,
    });
  }

  out.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  return out.slice(0, 100);
}

let cachedNews: { data: NormalizedArticle[]; fetchedAt: number; origin: 'live' | 'fallback' } | null = null;

function readFallbackNews(): NormalizedArticle[] {
  try {
    const fallbackPath = path.join(__dirname, 'src', 'data', 'initialNews.json');
    const raw = fs.readFileSync(fallbackPath, 'utf-8');
    return JSON.parse(raw) as NormalizedArticle[];
  } catch {
    return [];
  }
}

async function fetchLiveNews(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedNews && now - cachedNews.fetchedAt < CACHE_TTL_MS) {
    return cachedNews;
  }

  const combined: RawRepoItem[] = [];

  try {
    const [bingItems, repoRes] = await Promise.all([
      fetchBingRssItems(),
      fetch(REPO_NEWS_URL, { headers: { Accept: 'application/json' } }).catch(() => null),
    ]);
    combined.push(...bingItems);

    if (repoRes && repoRes.ok) {
      const rows = (await repoRes.json()) as RawRepoItem[];
      if (Array.isArray(rows)) combined.push(...rows);
    }

    if (combined.length > 0) {
      const normalized = normalizeList(combined);
      cachedNews = { data: normalized, fetchedAt: now, origin: 'live' };
      return cachedNews;
    }
    throw new Error('No upstream items returned');
  } catch (err) {
    console.warn('Live auto-sync warning, serving fallback snapshot:', err instanceof Error ? err.message : err);
    const fallback = readFallbackNews();
    cachedNews = { data: fallback, fetchedAt: now, origin: 'fallback' };
    return cachedNews;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/live-news', async (req, res) => {
    const force = req.query.refresh === '1';
    const result = await fetchLiveNews(force);
    res.json({
      articles: result.data,
      fetchedAt: new Date(result.fetchedAt).toISOString(),
      origin: result.origin,
      count: result.data.length,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`moe-news server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
