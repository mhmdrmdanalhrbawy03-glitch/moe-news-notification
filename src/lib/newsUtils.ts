import { NewsArticle } from '../types';

export const FALLBACK_IMAGES = {
  ministry: '/images/egypt_ministry_editorial_1798095424579.jpg',
  exams: '/images/egypt_exam_hall_1798095425569.jpg',
  stem: '/images/egypt_stem_lab_1798095425563.jpg',
  teachers: '/images/egypt_teachers_briefing_1798095434158.jpg',
} as const;

export function normalizeAssetPath(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) {
    return trimmed.replace('/src/assets/images/', '/images/');
  }
  return trimmed;
}

export function getFallbackImage(category: string): string {
  if (category === 'امتحانات' || category === 'البكالوريا والثانوية') {
    return FALLBACK_IMAGES.exams;
  }
  if (category === 'المعلمون والوظائف') {
    return FALLBACK_IMAGES.teachers;
  }
  if (category === 'مدارس ومصروفات' || category === 'أنشطة وفعاليات') {
    return FALLBACK_IMAGES.stem;
  }
  return FALLBACK_IMAGES.ministry;
}

const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

export function formatArabicToday(date = new Date()): string {
  return `${AR_DAYS[date.getDay()]} ${date.getDate()} ${AR_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatRelativeArabic(isoDate: string): string {
  if (!isoDate) return 'اليوم';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'حديثاً';

  const diffMs = Date.now() - parsed.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins >= 0 && mins < 60) return `قبل ${Math.max(1, mins)} دقيقة`;

  const hours = Math.floor(mins / 60);
  if (hours >= 1 && hours < 18) return `قبل ${hours} ساعة`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'أمس';
  if (days >= 2 && days <= 6) return `قبل ${days} أيام`;

  return `${parsed.getDate()} ${AR_MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function formatTimestampArabic(ts: unknown): string {
  if (!ts) return 'الآن';
  if (typeof ts === 'string') return formatRelativeArabic(ts);
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return formatRelativeArabic((ts as { toDate: () => Date }).toDate().toISOString());
  }
  return 'حديثاً';
}

export function timestampToIso(ts: unknown): string {
  if (!ts) return new Date().toISOString();
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function isSafeHttpOrAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

/** Normalizes Arabic text for forgiving search matching (hamza, ta-marbuta, alif-maqsura, tashkeel). */
export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildArticleSearchText(article: NewsArticle): string {
  return normalizeArabic(`${article.title} ${article.excerpt} ${article.source} ${article.category}`);
}
