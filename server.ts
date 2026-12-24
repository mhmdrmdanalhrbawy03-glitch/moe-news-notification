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
const CACHE_TTL_MS = 10 * 60 * 1000;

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

function normalizeImage(url: string): string {
  if (!url) return '';
  let clean = url.trim().replace(/^http:\/\//i, 'https://');
  if (clean.includes('bing.com/th')) {
    clean = clean.replace(/&(w|h|c|rs|qlt)=\d+/g, '') + '&w=1200&h=675&c=7&rs=1';
  }
  return clean;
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
  return out.slice(0, 90);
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

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(REPO_NEWS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (!resp.ok) {
      throw new Error(`Upstream HTTP ${resp.status}`);
    }

    const rows = (await resp.json()) as RawRepoItem[];
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('Upstream payload empty');
    }

    const normalized = normalizeList(rows);
    cachedNews = {
      data: normalized,
      fetchedAt: now,
      origin: 'live',
    };
    return cachedNews;
  } catch (err) {
    console.warn('Live moe-news sync failed, serving fallback snapshot:', err instanceof Error ? err.message : err);
    const fallback = readFallbackNews();
    cachedNews = {
      data: fallback,
      fetchedAt: now,
      origin: 'fallback',
    };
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
