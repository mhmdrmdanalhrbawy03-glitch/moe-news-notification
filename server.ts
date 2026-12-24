import * as cheerio from 'cheerio';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REPO_NEWS_URL = 'https://raw.githubusercontent.com/alherbawy550-a11y/moe-news/main/news.json';
const CACHE_TTL_MS = 3 * 60 * 1000;
const ARTICLE_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const ARTICLE_CACHE_MAX = 300;

// Broad Bing News RSS queries focused on complete readable Egyptian education sources
const BING_QUERIES = [
  'وزارة التربية والتعليم مصر',
  'وزير التربية والتعليم مصر',
  'الثانوية العامة البكالوريا مصر',
  'امتحانات نصف العام مصر',
  'مسابقة المعلمين وزارة التعليم',
  'الشهادة الإعدادية جدول الامتحانات مصر',
  'نتيجة امتحانات مصر التعليم',
  'وزارة التربية والتعليم site:youm7.com OR site:masrawy.com OR site:elbalad.news',
  'التعليم امتحانات site:dostor.org OR site:vetogate.com OR site:cairo24.com OR site:shorouknews.com',
  'معلمين مدارس مصروفات site:kashqol.com OR site:egypttelegraph.com OR site:filgamaa.com',
];

// Direct publisher RSS feeds verified live (UTF-8 Arabic XML)
const DIRECT_RSS_FEEDS: Array<{ source: string; url: string }> = [
  { source: 'صدى البلد', url: 'https://www.elbalad.news/rss.aspx?id=1' },
  { source: 'مصراوي', url: 'https://www.masrawy.com/rss/feed/25/rss.aspx' },
  { source: 'فيتو', url: 'https://www.vetogate.com/rss.aspx' },
];

const EDUCATION_KEYWORDS =
  /التربية والتعليم|وزير التعليم|التعليم الفني|الثانوية العامة|البكالوريا|الشهادة الإعدادية|المعلمين|مسابقة.*معلم|المدارس|مدرسة|الامتحانات|امتحان|مصروفات.*مدرس|طلاب.*ثانوي|أولى ثانوي|رياض الأطفال|التعليم العالي|جامعة القاهرة|جامعة الأزهر|الأزهر الشريف|تظلمات|نتيجة|منهج|المناهج|الفصل الدراسي|إجازة نصف العام|الكتب المدرسية|STEM/;

const EG_SOURCES = [
  'اليوم السابع', 'صدى البلد', 'القاهرة 24', 'مصراوي', 'الشروق', 'الدستور',
  'فيتو', 'كشكول', 'صوت الأمة',
];

// Strictly verified open Egyptian education publishers that return full readable HTML (HTTP 200)
const EG_DOMAINS = [
  'youm7.com', 'elbalad.news', 'cairo24.com', 'masrawy.com', 'shorouknews.com',
  'dostor.org', 'vetogate.com', 'soutalomma.com',
  'egypttelegraph.com', 'kashqol.com', 'filgamaa.com', 'youlyou.com',
];

// Domains blocked by Cloudflare/403 JS challenges, video-only stubs, or non-Egyptian sources —
// excluded completely so EVERY news card opens in FULL inside the site!
const BLOCKED_CLOUDFLARE_DOMAINS = [
  'almasryalyoum.com',
  'elwatannews.com',
  'alwafd.news',
  'akhbarelyom.com',
  'mobtada.com',
  'elghad.news',
  'daralmaref.com',
  'roayahnews.com',
  'elbaladtv.net',
  'nafeza2world.com',
  'tahiamasr.com',
  'mshireb.com',
  'maspero.eg',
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
  fullTextReady: boolean;
}

interface ExtractedArticlePayload {
  url: string;
  body: string;
  paragraphs: string[];
  images: string[];
  highlights: string[];
  author: string;
  leadImage: string;
  wordCount: number;
  readingMinutes: number;
  fullAvailable: boolean;
  fetchedAt: string;
}

const CATS: Array<[string, string[]]> = [
  ['امتحانات', ['امتحان', 'امتحانات', 'نتيجة', 'نتائج', 'جدول', 'لجان', 'تصحيح', 'الفرصة الثانية', 'درجات', 'التظلم', 'تظلمات']],
  ['المعلمون والوظائف', ['معلم', 'معلمين', 'المعلمين', 'مسابقة', 'تعيين', 'وظائف', 'تثبيت', 'مساعد', 'كادر', 'الأزهر', 'معلمات']],
  ['البكالوريا والثانوية', ['بكالوريا', 'الثانوية', 'ثانوي', 'ثانوى', 'الإعدادية', 'اعدادية', 'الشهادة', 'اولى ثانوي', 'أولى ثانوي']],
  ['مدارس ومصروفات', ['مدارس', 'مدرسة', 'مصروفات', 'خاصة', 'دولية', 'رياض أطفال', 'كتب', 'التحويل', 'فصل دراسي', 'تغذية', 'إجازة']],
  ['قرارات وبيانات', ['قرار', 'قرارات', 'بيان', 'تعليمات', 'وزير', 'الوزارة', 'رسميا', 'رسمياً', 'عاجل']],
  ['أنشطة وفعاليات', ['فعاليات', 'احتفالية', 'ملتقى', 'تكريم', 'معرض', 'مسابقة أوائل', 'إذاعة', 'ورشة', 'ندوة', 'أولمبياد', 'جامعة']],
];

const NON_EG = /قطر|السعودية|الكويت|الإمارات|الأردن|عمان|البحرين|تونس|الجزائر|المغرب|ليبيا|العراق|اليمن|لبنان/;
const BLOCK = /جريم|قتل|اعتداء|حادث|وفاة|وفيات|مصرع|ضبط|حبس|تحرش|جثة|انتحار|مشاجر|سرق|جنايات|محكمة/;

const NOISE_PATTERNS = [
  /اقرأ\s*(أيض[اً]|ايضا|المزيد)/,
  /تابع(وا|نا)\s*على/,
  /جميع الحقوق محفوظة/,
  /للاشتراك في/,
  /شارك\s*(الخبر|المقال)/,
  /انضم لقناتنا/,
  /تيليجرام|واتساب|فيسبوك|تويتر|إنستجرام|تيك توك|واتس اب/,
  /^المزيد من/,
  /^قد يهمك/,
  /^موضوعات متعلقة/,
  /^كتب\s*[:：]/,
  /^التفاصيل$/,
];

function categorize(title: string): string {
  for (const [name, keys] of CATS) {
    if (keys.some((k) => title.includes(k))) return name;
  }
  return 'أخبار الوزارة';
}

function decodeHtml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeImage(url: string): string {
  if (!url) return '';
  let clean = url.trim().replace(/^http:\/\//i, 'https://');
  if (!/^https:\/\//i.test(clean)) return '';
  if (clean.includes('bing.com/th')) {
    clean = clean.replace(/&(w|h|c|rs|qlt)=\d+/g, '') + '&w=1200&h=675&c=7&rs=1';
  }
  return clean;
}

function isBlockedCloudflare(link: string): boolean {
  const lower = link.toLowerCase();
  return BLOCKED_CLOUDFLARE_DOMAINS.some((d) => lower.includes(d));
}

function isEgyptianSource(_source: string, link: string): boolean {
  if (isBlockedCloudflare(link)) return false;
  const lower = link.toLowerCase();
  return EG_DOMAINS.some((d) => lower.includes(d));
}

function isAllowedArticleUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.includes(':')
  ) {
    return false;
  }
  if (EG_DOMAINS.some((d) => host === d || host.endsWith('.' + d))) return true;
  if (cachedNews?.data.some((a) => a.link === rawUrl)) return true;
  return false;
}

function splitLongParagraph(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 420) return [cleaned];

  const sentences = cleaned.split(/(?<=[.؟!])\s+/).filter((s) => s.trim().length > 12);
  if (sentences.length <= 2) return [cleaned];

  const grouped: string[] = [];
  let current = '';
  for (const s of sentences) {
    if (current && (current.length + s.length > 360 || current.split(/[.؟!]/).length >= 3)) {
      grouped.push(current.trim());
      current = s;
    } else {
      current = current ? `${current} ${s}` : s;
    }
  }
  if (current.trim()) grouped.push(current.trim());
  return grouped;
}

function extractHighlights(paragraphs: string[]): string[] {
  const allSentences = paragraphs
    .flatMap((p) => p.split(/(?<=[.؟!])\s+/))
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 40 && s.length <= 240);

  if (allSentences.length === 0) return [];

  const scored = allSentences.map((sentence, idx) => {
    let score = 0;
    if (/\d+/.test(sentence)) score += 3;
    if (/موعد|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر/.test(sentence)) score += 3;
    if (/أكد|أعلن|قررت|حددت|أوضح|كشف|شدد|وافق|أصدر/.test(sentence)) score += 2;
    if (/الثانوية|البكالوريا|الإعدادية|امتحان|المعلمين|مصروفات|درجات|نتيجة/.test(sentence)) score += 2;
    if (idx === 0) score += 1;
    return { sentence, score, idx };
  });

  return scored
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sentence);
}

function cleanParagraphList(rawLines: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of rawLines) {
    const cleaned = raw
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Keep short schedule/exam-date/bullet lines (e.g. "الخميس 21 يناير : العلوم")
    const isImportantShortLine =
      cleaned.length >= 16 && (/:|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|\d{4}|\d+%/.test(cleaned));
    if (cleaned.length < 28 && !isImportantShortLine) continue;
    if (NOISE_PATTERNS.some((re) => re.test(cleaned))) continue;

    for (const part of splitLongParagraph(cleaned)) {
      const key = part.slice(0, 60);
      if ((part.length < 24 && !isImportantShortLine) || seen.has(key)) continue;
      seen.add(key);
      out.push(part);
    }
  }
  return out;
}

const articleCache = new Map<string, { data: ExtractedArticlePayload; expiresAt: number }>();

async function extractFullArticle(url: string): Promise<ExtractedArticlePayload> {
  const cached = articleCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const emptyResult: ExtractedArticlePayload = {
    url,
    body: '',
    paragraphs: [],
    images: [],
    highlights: [],
    author: '',
    leadImage: '',
    wordCount: 0,
    readingMinutes: 1,
    fullAvailable: false,
    fetchedAt: new Date().toISOString(),
  };

  try {
    const resp = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ar-EG,ar;q=0.9,en;q=0.7',
      },
    });

    if (!resp.ok) return emptyResult;
    const html = await resp.text();
    if (!html || html.length < 1500) return emptyResult;

    if (/Just a moment\.\.\.|cf-browser-verification|Attention Required! \| Cloudflare/i.test(html.slice(0, 3000))) {
      return emptyResult;
    }

    const $ = cheerio.load(html);

    const metaImage =
      $('meta[property="og:image"]').attr('content') ||
      $('meta[name="twitter:image"]').attr('content') ||
      '';
    const metaAuthor =
      $('meta[name="author"]').attr('content') ||
      $('meta[property="article:author"]').attr('content') ||
      '';

    let ldBody = '';
    let ldAuthor = '';
    let ldImage = '';

    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const parsed = JSON.parse($(el).text());
        const nodes = Array.isArray(parsed)
          ? parsed
          : parsed && Array.isArray(parsed['@graph'])
          ? parsed['@graph']
          : [parsed];
        for (const node of nodes) {
          if (!node || typeof node !== 'object') continue;
          if (typeof node.articleBody === 'string' && node.articleBody.length > ldBody.length) {
            ldBody = node.articleBody;
          }
          if (!ldAuthor && node.author) {
            if (typeof node.author === 'string') ldAuthor = node.author;
            else if (typeof node.author.name === 'string') ldAuthor = node.author.name;
            else if (Array.isArray(node.author) && node.author[0]?.name) ldAuthor = String(node.author[0].name);
          }
          if (!ldImage && node.image) {
            if (typeof node.image === 'string') ldImage = node.image;
            else if (typeof node.image.url === 'string') ldImage = node.image.url;
            else if (Array.isArray(node.image) && typeof node.image[0] === 'string') ldImage = node.image[0];
          }
        }
      } catch {
        // Ignore malformed JSON-LD
      }
    });

    const leadImage = normalizeImage(ldImage || metaImage || '');

    $(
      'script, style, nav, footer, header, aside, iframe, noscript, form, button, svg, ' +
        '.share, .shared, .social, .related, .related-news, .more-news, .ads, .ad, .advertisement, ' +
        '.comments, .comment, .tags, .breadcrumb, .author-box, .sidebar, .read-more, .follow-us'
    ).remove();

    const selectors = [
      '#articleBody',
      '#ArticleBody',
      '[itemprop="articleBody"]',
      '.story',
      '.article-body',
      '.article-text',
      '.article_body',
      '.story-body',
      '.StoryBody',
      '.article-cont',
      '.ArticleDetails',
      '.paragraph-list',
      '.news-body',
      '.news-details',
      '.entry-content-single',
      '.entry-content',
      '.post-content',
      '.details-body',
      '.article__body',
      '.details',
      '.body-text',
      'article',
    ];

    let bestDomLines: string[] = [];
    let bestDomLen = 0;
    let bestImages: string[] = [];

    for (const sel of selectors) {
      const container = $(sel).first();
      if (!container.length) continue;

      // 1) Collect semantic prose elements (<p>, <h2>, <h3>, <h4>, <li>)
      const pLines = container
        .find('p, h2, h3, h4, li')
        .map((_, el) => $(el).text())
        .get();
      const cleanedP = cleanParagraphList(pLines);
      const pLen = cleanedP.join(' ').length;

      // 2) Fallback/augment for sites (like soutalomma.com or youm7.com) that wrap paragraphs in <div> or separate via <br>
      const directBlockLines = container
        .children('div, p, h2, h3, h4, ul, ol')
        .map((_, el) => $(el).text())
        .get();
      const cleanedDiv = cleanParagraphList(directBlockLines);
      const divLen = cleanedDiv.join(' ').length;

      // 3) Plain HTML split on <br> / block boundaries if direct children are sparse
      const rawSplitLines = (container.html() || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .split(/\n+/)
        .map((line) => decodeHtml(line));
      const cleanedRaw = cleanParagraphList(rawSplitLines);
      const rawLen = cleanedRaw.join(' ').length;

      // Choose the richest clean extraction inside this container
      let cleaned = cleanedP;
      let totalLen = pLen;
      if (divLen > totalLen * 1.15) {
        cleaned = cleanedDiv;
        totalLen = divLen;
      }
      if (rawLen > totalLen * 1.18 && cleanedRaw.length >= 2) {
        cleaned = cleanedRaw;
        totalLen = rawLen;
      }

      if (totalLen > bestDomLen) {
        bestDomLen = totalLen;
        bestDomLines = cleaned;

        // Collect clean inline editorial photos inside the article container
        const imgSet = new Set<string>();
        container.find('img').each((_, imgEl) => {
          const src =
            $(imgEl).attr('data-src') ||
            $(imgEl).attr('data-original') ||
            $(imgEl).attr('src') ||
            '';
          const normalized = normalizeImage(src);
          if (
            normalized &&
            normalized !== leadImage &&
            !/logo|icon|avatar|sprite|badge|ads|banner|svg|pixel|1x1|default|placeholder/i.test(normalized)
          ) {
            imgSet.add(normalized);
          }
        });
        bestImages = Array.from(imgSet).slice(0, 4);
      }
    }

    const ldParagraphs = ldBody ? cleanParagraphList(decodeHtml(ldBody).split(/\n+|\r\n+/)) : [];

    const chosenParagraphs =
      bestDomLen >= ldParagraphs.join(' ').length * 0.85 && bestDomLines.length >= 2
        ? bestDomLines
        : ldParagraphs.length >= 1
        ? ldParagraphs
        : bestDomLines;

    const fullBody = chosenParagraphs.join('\n\n');
    const wordCount = fullBody.split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));
    const fullAvailable = fullBody.length >= 180 && chosenParagraphs.length >= 2;

    const result: ExtractedArticlePayload = {
      url,
      body: fullBody,
      paragraphs: chosenParagraphs,
      images: bestImages,
      highlights: fullAvailable ? extractHighlights(chosenParagraphs) : [],
      author: (ldAuthor || metaAuthor || '').trim().slice(0, 80),
      leadImage,
      wordCount,
      readingMinutes,
      fullAvailable,
      fetchedAt: new Date().toISOString(),
    };

    if (articleCache.size >= ARTICLE_CACHE_MAX) {
      const oldestKey = articleCache.keys().next().value;
      if (oldestKey) articleCache.delete(oldestKey);
    }
    articleCache.set(url, {
      data: result,
      expiresAt: Date.now() + (fullAvailable ? ARTICLE_CACHE_TTL_MS : 5 * 60 * 1000),
    });

    return result;
  } catch {
    return emptyResult;
  }
}

async function fetchDirectPublisherRss(): Promise<RawRepoItem[]> {
  const results: RawRepoItem[] = [];
  await Promise.allSettled(
    DIRECT_RSS_FEEDS.map(async ({ source, url }) => {
      try {
        const resp = await fetch(url, {
          signal: AbortSignal.timeout(6000),
          headers: { 'User-Agent': 'Mozilla/5.0 Chrome/126.0.0.0' },
        });
        if (!resp.ok) return;
        const xml = await resp.text();
        const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
        for (const it of items) {
          const title = decodeHtml(it.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
          const linkRaw = (it.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
          const descRaw = it.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';
          const pub = (it.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '').trim();
          const mediaUrl =
            it.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
            it.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ||
            descRaw.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ||
            '';
          const excerpt = decodeHtml(descRaw).slice(0, 320);

          if (!title || !linkRaw) continue;
          // Keep only education-related stories from general publisher feeds
          if (!EDUCATION_KEYWORDS.test(title + ' ' + excerpt)) continue;
          results.push({ title, source, link: linkRaw, excerpt, pub, image: mediaUrl });
        }
      } catch {
        // Skip unreachable feed
      }
    }),
  );
  return results;
}

async function fetchBingRssItems(): Promise<RawRepoItem[]> {
  const results: RawRepoItem[] = [];
  await Promise.allSettled(
    BING_QUERIES.map(async (q) => {
      const url = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=RSS&setlang=ar&cc=EG&qft=sortbydate%3d%221%22`;
      try {
        const resp = await fetch(url, {
          signal: AbortSignal.timeout(5500),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; EducationNewsBot/1.0)' },
        });
        if (!resp.ok) return;
        const xml = await resp.text();
        const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
        for (const it of items) {
          const title = decodeHtml(it.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
          const source = decodeHtml(it.match(/<News:Source>([\s\S]*?)<\/News:Source>/)?.[1] || '');
          const rawLink = (it.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '').replace(/&amp;/g, '&').trim();
          const realMatch = rawLink.match(/[?&]url=([^&]+)/);
          const link = realMatch ? decodeURIComponent(realMatch[1]) : rawLink;
          const excerpt = decodeHtml(it.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '');
          const pub = (it.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '').trim();
          const image = (it.match(/<News:Image>([\s\S]*?)<\/News:Image>/)?.[1] || '').replace(/&amp;/g, '&').trim();
          if (!title || !link) continue;
          if (!isEgyptianSource(source, link)) continue;
          results.push({ title, source, link, excerpt, pub, image });
        }
      } catch {
        // Ignore single query failure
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
    // Enforce verified open Egyptian domains so EVERY article opens in FULL directly inside the site
    if (!isEgyptianSource(r.source || '', link)) continue;
    if (failedArticleUrls.has(link)) continue;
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
      excerpt: (r.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 320),
      image: normalizeImage(r.image || ''),
      pubDate,
      isCustom: false,
      fullTextReady: true,
    });
  }

  out.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  return out.slice(0, 120);
}

let cachedNews: { data: NormalizedArticle[]; fetchedAt: number; origin: 'live' | 'fallback' } | null = null;
const failedArticleUrls = new Set<string>();
let prewarming = false;

function prewarmTopArticles(articles: NormalizedArticle[]) {
  if (prewarming) return;
  prewarming = true;
  const targets = articles.slice(0, 24).filter((a) => !articleCache.has(a.link));
  Promise.allSettled(
    targets.map(async (a) => {
      const ext = await extractFullArticle(a.link);
      if (!ext.fullAvailable) {
        failedArticleUrls.add(a.link);
      }
    }),
  ).finally(() => {
    // Prune any articles whose full text failed to load so users never hit 2-line stubs
    if (cachedNews && failedArticleUrls.size > 0) {
      cachedNews = {
        ...cachedNews,
        data: cachedNews.data.filter((a) => !failedArticleUrls.has(a.link)),
      };
    }
    prewarming = false;
  });
}

function readFallbackNews(): NormalizedArticle[] {
  try {
    const fallbackPath = path.join(__dirname, 'src', 'data', 'initialNews.json');
    const raw = fs.readFileSync(fallbackPath, 'utf-8');
    const parsed = JSON.parse(raw) as NormalizedArticle[];
    return parsed
      .filter((item) => isEgyptianSource(item.source || '', item.link))
      .map((item) => ({ ...item, fullTextReady: true }));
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
    const [bingItems, directRssItems, repoRes] = await Promise.all([
      fetchBingRssItems(),
      fetchDirectPublisherRss(),
      fetch(REPO_NEWS_URL, { headers: { Accept: 'application/json' } }).catch(() => null),
    ]);
    combined.push(...directRssItems, ...bingItems);

    if (repoRes && repoRes.ok) {
      const rows = (await repoRes.json()) as RawRepoItem[];
      if (Array.isArray(rows)) combined.push(...rows);
    }

    if (combined.length > 0) {
      const normalized = normalizeList(combined);
      if (normalized.length > 0) {
        cachedNews = { data: normalized, fetchedAt: now, origin: 'live' };
        prewarmTopArticles(normalized);
        return cachedNews;
      }
    }
    throw new Error('No readable upstream items returned');
  } catch (err) {
    console.warn('Live auto-sync warning, serving fallback snapshot:', err instanceof Error ? err.message : err);
    const fallback = readFallbackNews();
    cachedNews = { data: fallback, fetchedAt: now, origin: 'fallback' };
    prewarmTopArticles(fallback);
    return cachedNews;
  }
}

const FIRESTORE_PROJECT_ID = 'gen-lang-client-0544862477';
const FIRESTORE_DATABASE_ID = 'ai-studio-32e8aae9-7702-4891-b7af-ac59d564e817';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getRequestOrigin(req: express.Request): string {
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const hostHeader = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  const proto = protoHeader || req.protocol || 'https';
  return `${proto}://${hostHeader}`;
}

function resolveAbsoluteImage(image: string, origin: string): string {
  if (!image) return `${origin}/src/assets/images/egypt_ministry_editorial_1798095424579.jpg`;
  if (/^https?:\/\//i.test(image)) return image;
  if (image.startsWith('/')) return `${origin}${image}`;
  return `${origin}/${image}`;
}

async function fetchPublishedFirestoreArticle(articleId: string): Promise<NormalizedArticle | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(articleId)) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/articles/${encodeURIComponent(articleId)}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return null;
    const doc = (await resp.json()) as {
      fields?: Record<string, { stringValue?: string; booleanValue?: boolean; timestampValue?: string }>;
    };
    const f = doc.fields;
    if (!f || f.status?.stringValue !== 'published') return null;
    return {
      id: articleId,
      title: f.title?.stringValue || 'أخبار التعليم',
      source: f.source?.stringValue || 'بيان خاص — أخبار التعليم',
      category: f.category?.stringValue || 'أخبار الوزارة',
      link: f.link?.stringValue || '',
      excerpt: f.excerpt?.stringValue || (f.body?.stringValue || '').slice(0, 260),
      image: normalizeImage(f.image?.stringValue || '') || f.image?.stringValue || '',
      pubDate: f.createdAt?.timestampValue || new Date().toISOString(),
      isCustom: true,
      fullTextReady: true,
    };
  } catch {
    return null;
  }
}

async function findArticleById(articleId: string): Promise<NormalizedArticle | null> {
  if (!articleId) return null;
  const result = await fetchLiveNews(false);
  const fromLive = result.data.find((a) => a.id === articleId);
  if (fromLive) return fromLive;
  const fromFallback = readFallbackNews().find((a) => a.id === articleId);
  if (fromFallback) return fromFallback;
  return await fetchPublishedFirestoreArticle(articleId);
}

function injectOpenGraphTags(
  templateHtml: string,
  meta: { title: string; description: string; image: string; url: string; siteName: string },
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.image);
  const safeUrl = escapeHtmlAttr(meta.url);
  const safeSite = escapeHtmlAttr(meta.siteName);

  let html = templateHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  const ogBlock = [
    `<meta name="description" content="${safeDesc}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="${safeSite}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:image" content="${safeImg}" />`,
    `<meta property="og:image:secure_url" content="${safeImg}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="675" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImg}" />`,
  ].join('\n    ');

  // Remove existing duplicate OG/description/twitter tags before injecting article-specific ones
  html = html
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '');

  return html.replace('</head>', `    ${ogBlock}\n  </head>`);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Prevent stale browser/CDN caching for live news, article extraction, and shared HTML
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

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

  app.get('/api/article-by-id/:id', async (req, res) => {
    const articleId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const article = await findArticleById(articleId);
    if (!article) {
      res.status(404).json({ error: 'الخبر غير موجود' });
      return;
    }
    res.json({ article });
  });

  app.get('/api/article', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isAllowedArticleUrl(rawUrl)) {
      res.status(400).json({ error: 'رابط المقال غير مسموح به أو غير صالح' });
      return;
    }
    const extracted = await extractFullArticle(rawUrl);
    res.json(extracted);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');

    const serveArticleHtml = async (req: express.Request, res: express.Response, articleId: string) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      try {
        const baseHtml = fs.readFileSync(distIndexPath, 'utf-8');
        const article = await findArticleById(articleId);
        if (!article) {
          res.type('html').send(baseHtml);
          return;
        }
        const origin = getRequestOrigin(req);
        const ogHtml = injectOpenGraphTags(baseHtml, {
          title: `${article.title} | أخبار التعليم`,
          description: article.excerpt || `اقرأ التفاصيل الكاملة داخل موقع أخبار التعليم — المصدر: ${article.source}`,
          image: resolveAbsoluteImage(article.image, origin),
          url: `${origin}/news/${encodeURIComponent(article.id)}`,
          siteName: 'أخبار التعليم',
        });
        res.type('html').send(ogHtml);
      } catch {
        res.sendFile(distIndexPath);
      }
    };

    app.get('/news/:id', (req, res) => {
      void serveArticleHtml(req, res, String(req.params.id || '').trim());
    });

    app.get('/', (req, res, next) => {
      const qId = typeof req.query.article === 'string' ? req.query.article.trim() : '';
      if (qId) {
        void serveArticleHtml(req, res, qId);
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      next();
    });

    app.use(
      express.static(distDir, {
        index: 'index.html',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    const serveDevArticleHtml = async (req: express.Request, res: express.Response, articleId: string) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const article = await findArticleById(articleId);
        if (!article) {
          res.type('html').send(transformed);
          return;
        }
        const origin = getRequestOrigin(req);
        const ogHtml = injectOpenGraphTags(transformed, {
          title: `${article.title} | أخبار التعليم`,
          description: article.excerpt || `اقرأ التفاصيل الكاملة داخل موقع أخبار التعليم — المصدر: ${article.source}`,
          image: resolveAbsoluteImage(article.image, origin),
          url: `${origin}/news/${encodeURIComponent(article.id)}`,
          siteName: 'أخبار التعليم',
        });
        res.type('html').send(ogHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        res.status(500).send('Internal Server Error');
      }
    };

    app.get('/news/:id', (req, res) => {
      void serveDevArticleHtml(req, res, String(req.params.id || '').trim());
    });

    app.get('/', (req, res, next) => {
      const qId = typeof req.query.article === 'string' ? req.query.article.trim() : '';
      if (qId) {
        void serveDevArticleHtml(req, res, qId);
        return;
      }
      next();
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`moe-news server running at http://localhost:${PORT}`);
    void fetchLiveNews(true);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
