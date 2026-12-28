import * as cheerio from 'cheerio';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const REPO_NEWS_URL = 'https://raw.githubusercontent.com/alherbawy550-a11y/moe-news/main/news.json';
const CACHE_TTL_MS = 3 * 60 * 1000;
const ARTICLE_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const ARTICLE_CACHE_MAX = 300;

const FIRESTORE_PROJECT_ID = 'gen-lang-client-0544862477';
const FIRESTORE_DATABASE_ID = 'ai-studio-32e8aae9-7702-4891-b7af-ac59d564e817';

// Comprehensive Bing News RSS queries covering ALL Egyptian, World, Economy, Sports, Tech, Arts, Health, Weather, Law & Education news
const BING_QUERIES: Array<{ query: string; categoryHint?: string }> = [
  // Egyptian Ministry of Education (kept full & strong)
  { query: 'وزارة التربية والتعليم اليوم مصر', categoryHint: 'أخبار الوزارة' },
  { query: 'امتحانات الترم الأول صفوف النقل الشهادة الإعدادية', categoryHint: 'امتحانات' },
  { query: 'الثانوية العامة البكالوريا المصرية', categoryHint: 'البكالوريا والثانوية' },
  { query: 'مسابقة المعلمين وزارة التربية والتعليم', categoryHint: 'المعلمون والوظائف' },
  { query: 'موعد إجازة نصف العام الدراسي مصر', categoryHint: 'مدارس ومصروفات' },
  // Egyptian General News
  { query: 'أخبار مصر العاجلة اليوم', categoryHint: 'أخبار مصر' },
  { query: 'قرارات الحكومة المصرية اليوم', categoryHint: 'أخبار مصر' },
  { query: 'أخبار المحافظات مصر اليوم', categoryHint: 'أخبار مصر' },
  // World / International News
  { query: 'أخبار العالم العاجلة اليوم', categoryHint: 'عالمي ودولي' },
  { query: 'أخبار الشرق الأوسط والعالم اليوم', categoryHint: 'عالمي ودولي' },
  // Economy & Business
  { query: 'سعر الدولار والذهب اليوم في مصر', categoryHint: 'اقتصاد وأعمال' },
  { query: 'أخبار الاقتصاد المصري والبنك المركزي', categoryHint: 'اقتصاد وأعمال' },
  // Sports
  { query: 'أخبار الرياضة المصرية الأهلي الزمالك اليوم', categoryHint: 'رياضة' },
  { query: 'دوري أبطال أوروبا محمد صلاح اليوم', categoryHint: 'رياضة' },
  // Technology
  { query: 'أخبار التكنولوجيا والذكاء الاصطناعي اليوم', categoryHint: 'تكنولوجيا' },
  // Arts & Culture
  { query: 'أخبار الفن والسينما والدراما مصر', categoryHint: 'فن وثقافة' },
  // Health & Science
  { query: 'أخبار الصحة والطب والعلوم اليوم', categoryHint: 'صحة وعلوم' },
  // Weather & Lifestyle
  { query: 'حالة الطقس اليوم في مصر درجات الحرارة', categoryHint: 'منوعات وطقس' },
  // Accidents & Judiciary
  { query: 'أخبار الحوادث والقضاء والنيابة مصر', categoryHint: 'حوادث وقضاء' },
  // Official Decisions, Schools & Tech boosters
  { query: 'قرارات مجلس الوزراء اليوم مصر بيان رسمي', categoryHint: 'قرارات وبيانات' },
  { query: 'رئيس الجمهورية السيسي توجيهات قرار اليوم', categoryHint: 'قرارات وبيانات' },
  { query: 'مصروفات المدارس الخاصة والدولية مصر 2026', categoryHint: 'مدارس ومصروفات' },
  { query: 'تعطيل الدراسة بسبب الطقس مصر', categoryHint: 'مدارس ومصروفات' },
  { query: 'أحدث الهواتف الذكية آيفون سامسونج ذكاء اصطناعي', categoryHint: 'تكنولوجيا' },
  { query: 'مهرجان القاهرة الرياضة أنشطة وفعاليات وزارة التعليم', categoryHint: 'أنشطة وفعاليات' },
  { query: 'وزارة التربية والتعليم التقييمات الأسبوعية والنماذج الاسترشادية', categoryHint: 'أخبار الوزارة' },
  { query: 'تنسيق الجامعات والكليات الخاصة والأهلية مصر', categoryHint: 'البكالوريا والثانوية' },
  { query: 'أسعار السيارات الجديدة والمستعملة في مصر اليوم', categoryHint: 'اقتصاد وأعمال' },
  { query: 'أخبار الكرة العالمية دوري أبطال أوروبا ميسي رونالدو', categoryHint: 'رياضة' },
  { query: 'اكتشافات طبية جديدة أدوية وعلاجات اليوم', categoryHint: 'صحة وعلوم' },
];

// Direct publisher RSS feeds verified HTTP 200 live & fresh (Egyptian + International Arabic newsrooms)
const DIRECT_RSS_FEEDS: Array<{ source: string; url: string; categoryHint?: string }> = [
  // International Arabic Newsrooms (World, Economy, Tech, Sports, Science, Culture)
  { source: 'BBC عربي', url: 'https://feeds.bbci.co.uk/arabic/middleeast/rss.xml', categoryHint: 'عالمي ودولي' },
  { source: 'BBC عربي', url: 'https://feeds.bbci.co.uk/arabic/world/rss.xml', categoryHint: 'عالمي ودولي' },
  { source: 'BBC عربي', url: 'https://feeds.bbci.co.uk/arabic/business/rss.xml', categoryHint: 'اقتصاد وأعمال' },
  { source: 'BBC عربي', url: 'https://feeds.bbci.co.uk/arabic/scienceandtech/rss.xml', categoryHint: 'تكنولوجيا' },
  { source: 'الجزيرة نت', url: 'https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9', categoryHint: 'عالمي ودولي' },
  { source: 'سكاي نيوز عربية', url: 'https://www.skynewsarabia.com/rss', categoryHint: 'عالمي ودولي' },
  { source: 'سكاي نيوز عربية', url: 'https://www.skynewsarabia.com/rss/world.xml', categoryHint: 'عالمي ودولي' },
  { source: 'سكاي نيوز عربية', url: 'https://www.skynewsarabia.com/rss/middle-east.xml', categoryHint: 'عالمي ودولي' },
  { source: 'سكاي نيوز عربية', url: 'https://www.skynewsarabia.com/rss/business.xml', categoryHint: 'اقتصاد وأعمال' },
  { source: 'سكاي نيوز عربية', url: 'https://www.skynewsarabia.com/rss/sport.xml', categoryHint: 'رياضة' },
  { source: 'سكاي نيوز عربية', url: 'https://www.skynewsarabia.com/rss/varieties.xml', categoryHint: 'منوعات وطقس' },
  { source: 'DW عربية', url: 'https://rss.dw.com/xml/rss-ar-all', categoryHint: 'عالمي ودولي' },
  { source: 'CNN بالعربية', url: 'https://arabic.cnn.com/api/v1/rss/rss.xml', categoryHint: 'عالمي ودولي' },
  { source: 'RT Arabic', url: 'https://arabic.rt.com/rss/', categoryHint: 'عالمي ودولي' },
  // Egyptian Newsrooms (General, Sports, Economy, World, Arts, Crime, Education)
  { source: 'صدى البلد', url: 'https://www.elbalad.news/rss.aspx?id=1', categoryHint: 'أخبار مصر' },
  { source: 'صدى البلد', url: 'https://www.elbalad.news/rss.aspx?id=2', categoryHint: 'رياضة' },
  { source: 'صدى البلد', url: 'https://www.elbalad.news/rss.aspx?id=6', categoryHint: 'اقتصاد وأعمال' },
  { source: 'صدى البلد', url: 'https://www.elbalad.news/rss.aspx?id=4', categoryHint: 'عالمي ودولي' },
  { source: 'صدى البلد', url: 'https://www.elbalad.news/rss.aspx?id=3', categoryHint: 'فن وثقافة' },
  { source: 'مصراوي', url: 'https://www.masrawy.com/rss/feed/25/rss.aspx', categoryHint: 'أخبار مصر' },
  { source: 'فيتو', url: 'https://www.vetogate.com/rss.aspx?id=1', categoryHint: 'أخبار مصر' },
  { source: 'فيتو', url: 'https://www.vetogate.com/rss.aspx?id=2', categoryHint: 'رياضة' },
  { source: 'فيتو', url: 'https://www.vetogate.com/rss.aspx?id=3', categoryHint: 'اقتصاد وأعمال' },
  { source: 'فيتو', url: 'https://www.vetogate.com/rss.aspx?id=4', categoryHint: 'فن وثقافة' },
  { source: 'فيتو', url: 'https://www.vetogate.com/rss.aspx?id=5', categoryHint: 'حوادث وقضاء' },
  { source: 'كشكول', url: 'https://www.kashqol.com/rss.aspx', categoryHint: 'أخبار مصر' },
  { source: 'القاهرة 24', url: 'https://www.cairo24.com/rss.aspx', categoryHint: 'أخبار مصر' },
];

// Verified open Egyptian & international Arabic news domains returning full readable HTML (HTTP 200)
const OPEN_NEWS_DOMAINS = [
  // Egyptian open publishers
  'youm7.com', 'elbalad.news', 'cairo24.com', 'masrawy.com', 'shorouknews.com',
  'dostor.org', 'vetogate.com', 'soutalomma.com', 'elaosboa.com', 'alsbbora.info',
  'egypttelegraph.com', 'kashqol.com', 'filgamaa.com', 'youlyou.com',
  // International Arabic open newsrooms
  'bbc.com', 'bbci.co.uk', 'aljazeera.net', 'skynewsarabia.com',
  'dw.com', 'arabic.cnn.com', 'arabic.rt.com', 'rtarabic.com',
];

// Domains blocked by Cloudflare/403 JS challenges or video-only stubs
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
  'france24.com',
];

const MAX_ARTICLE_AGE_DAYS = 14;
const MAX_TOTAL_ARTICLES = 420;
const MAX_PER_CATEGORY = 40;

interface RawRepoItem {
  title?: string;
  source?: string;
  link?: string;
  excerpt?: string;
  pub?: string;
  image?: string;
  categoryHint?: string;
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
  isBreaking?: boolean;
}

const URGENT_HEADLINE_RE =
  /^(?:عاجل|بيان عاجل|قرار عاجل)|(?:قرار رسمي|بيان رسمي|توجيهات رئاسية|البنك المركزي.*(?:الفائدة|قرار)|تعطيل الدراسة|إجازة رسمية|زلزال|طوارئ|نتيجة الثانوية العامة|نتيجة الشهادة الإعدادية|موعد امتحانات)/;

export interface ExtractedArticlePayload {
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

// Strong Ministry of Education regex so K-12 education stories always route into Education categories
const MOE_CORE_RE =
  /وزارة التربية والتعليم|التربية والتعليم|وزير التربية والتعليم|وزير التعليم|محمد عبد اللطيف|الثانوية العامة|البكالوريا|الشهادة الإعدادية|صفوف النقل|المدارس|مدرسة|أولى ثانوي|ثانية ثانوي|الابتدائي|الابتدائية|الإعدادي|الإعدادية|إجازة نصف العام|النماذج الاسترشادية|التقييمات الأسبوعية|التوكاتسو|مسابقة.*معلم|30 ألف معلم|المعلمين|معلم مساعد|المعاهد الأزهرية|رياض الأطفال|مصروفات.*مدرس|مصاريف.*مدرس/;

const CATS: Array<[string, RegExp]> = [
  // Specific Ministry of Education sub-categories first (when story is genuinely education)
  ['البكالوريا والثانوية', /بكالوريا|الثانوية العامة|ثانوي|أولى ثانوي|ثانية ثانوي|الشهادة الإعدادية|الصف الثالث الإعدادي/],
  ['المعلمون والوظائف', /معلم|معلمين|المعلمين|معلمات|مسابقة.*معلم|30 ألف معلم|كادر المعلم|تعيين.*معلم/],
  ['امتحانات', /امتحانات|امتحان|جدول.*امتحان|لجان الامتحان|تصحيح|تظلمات.*(?:الثانوية|الإعدادية|الأزهر)|نظام البوكليت|النماذج الاسترشادية|نتيجة.*(?:الإعدادية|الثانوية)/],
  ['مدارس ومصروفات', /مدارس|مدرسة|مصروفات.*مدرس|مصاريف.*مدرس|رياض الأطفال|الكتب المدرسية|التوكاتسو|إجازة نصف العام|تعطيل الدراسة/],
  // General Egyptian & World News Categories
  ['رياضة', /كرة القدم|الأهلي|الزمالك|بيراميدز|الدوري المصري|الدوري الإنجليزي|الدوري الإسباني|دوري أبطال|منتخب مصر|محمد صلاح|ليفربول|ريال مدريد|برشلونة|مانشستر|حسام حسن|الأولمبياد|كأس العالم|كأس الأمم|مباراة|مدرب|فيفا|يويفا|تنس|كرة السلة|كرة اليد|الملاعب|انتقالات/],
  ['اقتصاد وأعمال', /الدولار|سعر الذهب|عيار 21|الذهب|البورصة|البنك المركزي|أسعار الصرف|التضخم|الفائدة|النفط|البترول|الغاز|أسعار السلع|الفراخ|الدواجن|الاستثمار|الناتج المحلي|صندوق النقد|الموازنة|الجنيه المصري|الريال|اليورو|البيتكوين|العملات الرقمية|الضرائب|الصادرات|الجمارك|الشركات|اقتصاد/],
  ['تكنولوجيا', /ذكاء اصطناعي|الذكاء الاصطناعي|ChatGPT|أوبن إيه آي|جوجل|آبل|آيفون|سامسونج|مايكروسوفت|ميتا|إنستجرام|واتساب|تيليجرام|فيسبوك|تيك توك|أمن سيبراني|هواتف|هاتف ذكي|تطبيق|إنترنت|شرائح|تكنولوجيا|روبوت|الفضاء|ناسا|أقمار صناعية|إيلون ماسك|سبيس إكس/],
  ['فن وثقافة', /فيلم|سينما|مسلسل|دراما|مهرجان|أغنية|مطرب|فنان|فنانة|ممثل|ممثلة|مسرح|كتاب|معرض القاهرة للكتاب|رواية|ثقافة|تراث|أوبرا|موسيقى|هوليوود|أوسكار|ترفيه/],
  ['صحة وعلوم', /صحة|وزارة الصحة|طبيب|أطباء|مستشفى|مرض|علاج|لقاح|دواء|فيروس|سرطان|تغذية|السمنة|القلب|السكري|علمي|علماء|دراسة علمية|بحث علمي|البيئة|التغير المناخي|الاحتباس الحراري|تلوث الهواء|أبحاث/],
  ['حوادث وقضاء', /النيابة العامة|محكمة|قضاء|جنايات|مصرع|حادث|ضبط|حبس|سجن|جريمة|سرقة|قتل|تحقيقات|المتهم|الشرطة|الداخلية|إنقاذ|حريق|غرق|إصابة|انقلاب/],
  ['منوعات وطقس', /الطقس|الأرصاد|درجات الحرارة|أمطار|رياح|شبورة|سيول|موجة برد|موجة حارة|فلك|أبراج|رمضان|عيد|الأعياد|السفر|سياحة|منوعات|وصفات|موضة|زواج|دعاء|دار الإفتاء|المفتي|القرآن/],
  ['قرارات وبيانات', /بيان رسمي|قرار وزاري|رئاسة الجمهورية|مجلس الوزراء|مدبولي|السيسي|البرلمان|مجلس النواب|تعليمات رسمية/],
  ['أنشطة وفعاليات', /احتفالية|ملتقى|تكريم|معرض|ورشة عمل|ندوة|مؤتمر/],
];

const NOISE_PATTERNS = [
  /اقرأ\s*(أيض[اً]|ايضا|المزيد)\s*[:：]?/,
  /تابع(وا|نا)\s*(أخبارنا\s*)?على\s*(فيسبوك|تويتر|إنستجرام|تيك توك|تيليجرام|واتساب|جوجل)/,
  /جميع الحقوق محفوظة/,
  /للاشتراك في\s*(قناة|خدمة|النشرة)/,
  /شارك\s*(الخبر|المقال)\s*(عبر|على)/,
  /انضم\s*(الآن\s*)?(ل|إلى)\s*قناتنا/,
  /^المزيد من/,
  /^قد يهمك/,
  /^موضوعات متعلقة/,
  /^التفاصيل$/,
];

const WORLD_SOURCES = /BBC عربي|الجزيرة نت|سكاي نيوز عربية|DW عربية|CNN بالعربية|RT Arabic|إندبندنت عربية/;
const EGYPT_MENTION = /مصر|القاهرة|الجيزة|الإسكندرية|الأقصر|أسوان|المنصورة|طنطا|السويس|بورسعيد|الإسماعيلية|المنيا|أسيوط|سوهاج|قنا|الفيوم|الشرقية|الدقهلية|القليوبية|الغربية|المنوفية|البحيرة|دمياط|السيسي|مدبولي|الجنيه/;
const WORLD_MENTION = /ترامب|أمريكا|الولايات المتحدة|واشنطن|أوروبا|روسيا|موسكو|أوكرانيا|كييف|الصين|بكين|اليابان|إسرائيل|غزة|فلسطين|لبنان|سوريا|العراق|إيران|طهران|تركيا|فرنسا|باريس|ألمانيا|برلين|بريطانيا|لندن|السودان|اليمن|الأمم المتحدة|الناتو|الاتحاد الأوروبي/;

function categorize(title: string, excerpt = '', hint?: string): string {
  const combined = `${title} ${excerpt}`;
  // 1. Prioritize genuine Ministry of Education stories cleanly
  if (MOE_CORE_RE.test(title) || (MOE_CORE_RE.test(excerpt) && !WORLD_SOURCES.test(hint || ''))) {
    if (CATS[0][1].test(title)) return 'البكالوريا والثانوية';
    if (CATS[1][1].test(title)) return 'المعلمون والوظائف';
    if (CATS[2][1].test(title)) return 'امتحانات';
    if (CATS[3][1].test(title)) return 'مدارس ومصروفات';
    if (/قرار|بيان|رسميا|رسمياً|عاجل/.test(title)) return 'قرارات وبيانات';
    if (/معرض|تكريم|مسابقة أوائل|إذاعة|ورشة|ندوة|احتفالية/.test(title)) return 'أنشطة وفعاليات';
    return 'أخبار الوزارة';
  }

  // 2. Match general Egyptian & World topic categories on title first
  for (const [name, re] of CATS.slice(4)) {
    if (re.test(title)) return name;
  }

  // 3. Guard against misclassified Bing hints: check excerpt for strong topic signals before trusting hint
  for (const [name, re] of CATS.slice(4, 11)) {
    if (re.test(excerpt)) return name;
  }

  // 4. Respect explicit RSS/query category hint when unambiguous
  if (hint && ['رياضة', 'اقتصاد وأعمال', 'تكنولوجيا', 'فن وثقافة', 'صحة وعلوم', 'حوادث وقضاء', 'منوعات وطقس', 'قرارات وبيانات', 'مدارس ومصروفات', 'أنشطة وفعاليات'].includes(hint)) {
    return hint;
  }

  // 5. Route between Egypt vs World cleanly
  if (WORLD_MENTION.test(title) && !EGYPT_MENTION.test(title)) return 'عالمي ودولي';
  if (EGYPT_MENTION.test(title)) return 'أخبار مصر';
  if (hint === 'عالمي ودولي') return 'عالمي ودولي';
  if (WORLD_MENTION.test(combined) && !EGYPT_MENTION.test(combined)) return 'عالمي ودولي';

  return hint || 'أخبار مصر';
}

function decodeHtml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeImage(url: string): string {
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

function isAllowedNewsSource(_source: string, link: string): boolean {
  if (isBlockedCloudflare(link)) return false;
  const lower = link.toLowerCase();
  return OPEN_NEWS_DOMAINS.some((d) => lower.includes(d));
}

let cachedNews: { data: NormalizedArticle[]; fetchedAt: number; origin: 'live' | 'fallback' } | null = null;
const failedArticleUrls = new Set<string>();
const articleCache = new Map<string, { data: ExtractedArticlePayload; expiresAt: number }>();
let prewarming = false;

export function isAllowedArticleUrl(rawUrl: string): boolean {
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
  if (OPEN_NEWS_DOMAINS.some((d) => host === d || host.endsWith('.' + d))) return true;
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
      .replace(/<[^>]+>/g, ' ')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (/^(كتب|كتبت)\s*[:：]/.test(cleaned) && cleaned.length < 90) continue;
    const isImportantShortLine =
      cleaned.length >= 16 &&
      /:|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|\d{4}|\d+%/.test(cleaned);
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

export async function extractFullArticle(url: string): Promise<ExtractedArticlePayload> {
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
      '.eventContent',
      '.post-content',
      '.details-body',
      '.article__body',
      '.details',
      '.body-text',
      'article',
      'main',
    ];

    let bestDomLines: string[] = [];
    let bestDomLen = 0;
    let bestImages: string[] = [];

    for (const sel of selectors) {
      const container = $(sel).first();
      if (!container.length) continue;

      const pLines = container
        .find('p, h2, h3, h4, li')
        .map((_, el) => $(el).text())
        .get();
      const cleanedP = cleanParagraphList(pLines);
      const pLen = cleanedP.join(' ').length;

      const directBlockLines = container
        .children('div, p, h2, h3, h4, ul, ol')
        .map((_, el) => $(el).text())
        .get();
      const cleanedDiv = cleanParagraphList(directBlockLines);
      const divLen = cleanedDiv.join(' ').length;

      const rawSplitLines = (container.html() || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .split(/\n+/)
        .map((line) => decodeHtml(line));
      const cleanedRaw = cleanParagraphList(rawSplitLines);
      const rawLen = cleanedRaw.join(' ').length;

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
    DIRECT_RSS_FEEDS.map(async ({ source, url, categoryHint }) => {
      try {
        const resp = await fetch(url, {
          signal: AbortSignal.timeout(6000),
          headers: { 'User-Agent': 'Mozilla/5.0 Chrome/126.0.0.0' },
        });
        if (!resp.ok) return;
        const xml = await resp.text();
        const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
        for (const it of items) {
          const title = decodeHtml(it.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
          const linkRaw = (it.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '')
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replace(/&amp;/g, '&')
            .trim();
          const descRaw = it.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';
          const pub = (it.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '').trim();
          const mediaUrl =
            it.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
            it.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
            it.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ||
            descRaw.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ||
            '';
          const excerpt = decodeHtml(descRaw).slice(0, 320);

          if (!title || !linkRaw) continue;
          if (/فيديو|بودكاست\s*[:|]/.test(title) && excerpt.length < 40) continue;
          results.push({ title, source, link: linkRaw, excerpt, pub, image: mediaUrl, categoryHint });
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
    BING_QUERIES.map(async ({ query, categoryHint }) => {
      const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=RSS&setlang=ar&cc=EG&qft=sortbydate%3d%221%22`;
      try {
        const resp = await fetch(url, {
          signal: AbortSignal.timeout(5500),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsPortalBot/1.0)' },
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
          if (!isAllowedNewsSource(source, link)) continue;
          results.push({ title, source, link, excerpt, pub, image, categoryHint });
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
  const allValid: NormalizedArticle[] = [];
  const cutoffMs = Date.now() - MAX_ARTICLE_AGE_DAYS * 24 * 60 * 60 * 1000;

  for (const r of rows) {
    const title = (r.title || '').trim();
    const link = (r.link || '').trim();
    const excerpt = (r.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 320);
    if (!title || !link) continue;
    if (!isAllowedNewsSource(r.source || '', link)) continue;
    if (failedArticleUrls.has(link)) continue;
    if (title.length < 14) continue;

    let pubDate = '';
    if (r.pub) {
      const parsed = new Date(r.pub);
      if (!Number.isNaN(parsed.getTime())) {
        if (parsed.getTime() < cutoffMs) continue;
        if (parsed.getTime() > Date.now() + 2 * 60 * 60 * 1000) continue;
        pubDate = parsed.toISOString();
      }
    }
    if (!pubDate) continue;

    const dedupeKey = title
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, '')
      .slice(0, 44);
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const id = 'rss-' + crypto.createHash('sha1').update(link).digest('hex').slice(0, 14);
    const cachedExt = articleCache.get(link)?.data;
    const rawImage = normalizeImage(r.image || '');
    const bestImage =
      (cachedExt?.leadImage && cachedExt.leadImage.startsWith('https://') ? cachedExt.leadImage : '') || rawImage;

    allValid.push({
      id,
      title,
      source: (r.source || 'أخبار اليوم').trim(),
      category: categorize(title, excerpt, r.categoryHint),
      link,
      excerpt,
      image: bestImage,
      pubDate,
      isCustom: false,
      fullTextReady: cachedExt ? cachedExt.fullAvailable : true,
      isBreaking: URGENT_HEADLINE_RE.test(title),
    });
  }

  // Sort freshest first, then balance per category so every Egyptian, world & education section stays rich
  allValid.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  const catCounts = new Map<string, number>();
  const balanced: NormalizedArticle[] = [];
  for (const art of allValid) {
    const count = catCounts.get(art.category) || 0;
    if (count >= MAX_PER_CATEGORY) continue;
    catCounts.set(art.category, count + 1);
    balanced.push(art);
    if (balanced.length >= MAX_TOTAL_ARTICLES) break;
  }
  return balanced;
}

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
    if (cachedNews && failedArticleUrls.size > 0) {
      cachedNews = {
        ...cachedNews,
        data: cachedNews.data.filter((a) => !failedArticleUrls.has(a.link)),
      };
    }
    prewarming = false;
  });
}

export function readFallbackNews(): NormalizedArticle[] {
  try {
    const fallbackPath = path.join(process.cwd(), 'src', 'data', 'initialNews.json');
    const raw = fs.readFileSync(fallbackPath, 'utf-8');
    const parsed = JSON.parse(raw) as NormalizedArticle[];
    return parsed
      .filter((item) => isAllowedNewsSource(item.source || '', item.link))
      .map((item) => ({ ...item, fullTextReady: true }));
  } catch {
    return [];
  }
}

export async function fetchLiveNews(forceRefresh = false, skipPrewarm = false) {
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
        if (!skipPrewarm) prewarmTopArticles(normalized);
        return cachedNews;
      }
    }
    throw new Error('No readable upstream items returned');
  } catch (err) {
    console.warn('Live auto-sync warning, serving fallback snapshot:', err instanceof Error ? err.message : err);
    const fallback = readFallbackNews();
    cachedNews = { data: fallback, fetchedAt: now, origin: 'fallback' };
    if (!skipPrewarm) prewarmTopArticles(fallback);
    return cachedNews;
  }
}

export async function fetchPublishedFirestoreArticle(articleId: string): Promise<NormalizedArticle | null> {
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

function inferImageMimeType(url: string): string {
  const lower = url.toLowerCase().split('?')[0];
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

export async function findArticleById(articleId: string): Promise<NormalizedArticle | null> {
  if (!articleId) return null;
  let found: NormalizedArticle | null = null;
  const result = await fetchLiveNews(false, true);
  found = result.data.find((a) => a.id === articleId) || null;
  if (!found) {
    found = readFallbackNews().find((a) => a.id === articleId) || null;
  }
  if (!found) {
    found = await fetchPublishedFirestoreArticle(articleId);
  }
  if (!found) return null;

  // Upgrade Bing thumbnails or missing images to the publisher's full-res og:image for crisp link previews
  if (
    !found.isCustom &&
    found.link &&
    (!found.image || found.image.includes('bing.com/th'))
  ) {
    try {
      const ext = await extractFullArticle(found.link);
      if (ext.leadImage && ext.leadImage.startsWith('https://')) {
        found = { ...found, image: ext.leadImage };
      }
    } catch {
      // Keep existing image
    }
  }
  return found;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Hosts that block WhatsApp/Facebook/Telegram bot image fetches with 403/XML (proxied via /api/og-image)
export const OG_IMAGE_PROXY_HOSTS = [
  'cdn.dostor.org',
  'media.gemini.media',
  'www.dostor.org',
  'www.masrawy.com',
];

export const ALLOWED_OG_IMAGE_HOST_SUFFIXES = [
  'dostor.org',
  'gemini.media',
  'masrawy.com',
  'youm7.com',
  'elbalad.news',
  'cairo24.com',
  'kashqol.com',
  'vetogate.com',
  'soutalomma.com',
  'elaosboa.com',
  'alsbbora.info',
  'egypttelegraph.com',
  'youlyou.com',
  'shorouknews.com',
  'exactdn.com',
  'filgamaa.com',
  'bing.com',
  // International Arabic newsroom CDNs
  'bbci.co.uk',
  'bbc.com',
  'aljazeera.net',
  'skynewsarabia.com',
  'dw.com',
  'cnn.com',
  'rt.com',
  'rtarabic.com',
  'russiatoday.com',
  'independentarabia.com',
  'static.independent.co.uk',
];

export function isAllowedOgImageUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.includes(':')
  ) {
    return false;
  }
  return ALLOWED_OG_IMAGE_HOST_SUFFIXES.some((s) => host === s || host.endsWith('.' + s));
}

export function resolveAbsoluteImage(image: string, origin: string): string {
  if (!image) return `${origin}/images/egypt_ministry_editorial_1798095424579.jpg`;
  const normalized = image.startsWith('/src/assets/images/')
    ? image.replace('/src/assets/images/', '/images/')
    : image;
  if (/^https?:\/\//i.test(normalized)) {
    try {
      const host = new URL(normalized).hostname.toLowerCase();
      if (OG_IMAGE_PROXY_HOSTS.some((h) => host === h || host.endsWith('.' + h))) {
        return `${origin}/api/og-image?url=${encodeURIComponent(normalized)}`;
      }
    } catch {
      return `${origin}/images/egypt_ministry_editorial_1798095424579.jpg`;
    }
    return normalized;
  }
  if (normalized.startsWith('/')) return `${origin}${normalized}`;
  return `${origin}/${normalized}`;
}

export function injectOpenGraphTags(
  templateHtml: string,
  meta: { title: string; description: string; image: string; url: string; siteName: string },
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.image);
  const safeImgType = escapeHtmlAttr(inferImageMimeType(meta.image));
  const safeUrl = escapeHtmlAttr(meta.url);
  const safeSite = escapeHtmlAttr(meta.siteName);

  let html = templateHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  const ogBlock = [
    `<meta name="description" content="${safeDesc}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:locale" content="ar_EG" />`,
    `<meta property="og:site_name" content="${safeSite}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:image" content="${safeImg}" />`,
    `<meta property="og:image:secure_url" content="${safeImg}" />`,
    `<meta property="og:image:type" content="${safeImgType}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="675" />`,
    `<meta property="og:image:alt" content="${safeTitle}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImg}" />`,
    `<meta name="twitter:image:alt" content="${safeTitle}" />`,
  ].join('\n    ');

  html = html
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '');

  return html.replace('</head>', `    ${ogBlock}\n  </head>`);
}
