import { MarketPulseSnapshot } from '../components/home/MarketShareModal';
import { NewsArticle, NotificationItem } from '../types';
import { normalizeArabic } from './newsUtils';

export const ALERT_PREFS_KEY = 'moe-news-alert-prefs';
export const AUTO_ALERTS_KEY = 'moe-news-auto-alerts';
export const SEEN_ARTICLE_IDS_KEY = 'moe-news-seen-article-ids';
export const LAST_MARKET_KEY = 'moe-news-last-market-snapshot';
export const WATCHLIST_STORAGE_KEY = 'moe-news-keyword-watchlist';
export const FAV_CATS_STORAGE_KEY = 'moe-news-fav-categories';

export type AutoAlertReason = 'important' | 'category' | 'keyword' | 'market';

export interface AlertPreferences {
  importantEnabled: boolean;
  marketEnabled: boolean;
  soundEnabled: boolean;
  followedCategories: string[];
}

export interface AutoAlertItem extends NotificationItem {
  isAuto: true;
  reason: AutoAlertReason;
  category?: string;
}

interface StoredMarketSnapshot {
  cityId: string;
  usd?: number;
  gold21?: number;
  weatherCode?: number;
  updatedAt: number;
}

const MAX_AUTO_ALERTS = 60;
const MAX_SEEN_IDS = 500;

const URGENT_ALERT_RE =
  /عاجل|قرار رسمي|بيان رسمي|توجيهات رئاسية|البنك المركزي|رفع الفائدة|خفض الفائدة|تعطيل الدراسة|إجازة رسمية|نتيجة الثانوية|نتيجة الشهادة|موعد امتحانات|جدول الامتحانات|زلزال|حالة طوارئ|تغيير سعر|صرف معاشات/;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function readAlertPrefs(): AlertPreferences {
  const fallbackFavs = safeReadJson<string[]>(FAV_CATS_STORAGE_KEY, []);
  const parsed = safeReadJson<Partial<AlertPreferences> | null>(ALERT_PREFS_KEY, null);
  return {
    importantEnabled: parsed?.importantEnabled ?? true,
    marketEnabled: parsed?.marketEnabled ?? true,
    soundEnabled: parsed?.soundEnabled ?? true,
    followedCategories: Array.isArray(parsed?.followedCategories)
      ? parsed.followedCategories.filter((x) => typeof x === 'string')
      : Array.isArray(fallbackFavs)
      ? fallbackFavs.filter((x) => typeof x === 'string')
      : [],
  };
}

export function saveAlertPrefs(prefs: AlertPreferences): void {
  safeWriteJson(ALERT_PREFS_KEY, prefs);
}

export function readFollowedKeywords(): string[] {
  const raw = safeReadJson<unknown>(WATCHLIST_STORAGE_KEY, ['مصر', 'الدولار', 'الأهلي', 'امتحانات']);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && x.trim().length >= 2) : [];
}

export function saveFollowedKeywords(keywords: string[]): void {
  safeWriteJson(WATCHLIST_STORAGE_KEY, keywords);
}

export function readAutoAlerts(): AutoAlertItem[] {
  const raw = safeReadJson<unknown>(AUTO_ALERTS_KEY, []);
  return Array.isArray(raw) ? (raw as AutoAlertItem[]) : [];
}

export function saveAutoAlerts(items: AutoAlertItem[]): void {
  safeWriteJson(AUTO_ALERTS_KEY, items.slice(0, MAX_AUTO_ALERTS));
}

export function clearAutoAlerts(): void {
  safeWriteJson(AUTO_ALERTS_KEY, []);
}

export function readSeenArticleIds(): Set<string> {
  const raw = safeReadJson<unknown>(SEEN_ARTICLE_IDS_KEY, []);
  return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
}

export function saveSeenArticleIds(ids: Set<string>): void {
  const list = Array.from(ids);
  const trimmed = list.length > MAX_SEEN_IDS ? list.slice(list.length - MAX_SEEN_IDS) : list;
  safeWriteJson(SEEN_ARTICLE_IDS_KEY, trimmed);
}

export function isImportantArticle(article: NewsArticle): boolean {
  if (article.isBreaking || article.isPinned) return true;
  return URGENT_ALERT_RE.test(article.title);
}

export function evaluateNewArticlesForAlerts(
  articles: NewsArticle[],
  prefs: AlertPreferences,
  keywords: string[],
): AutoAlertItem[] {
  if (typeof window === 'undefined' || articles.length === 0) return [];

  const seen = readSeenArticleIds();
  const isFirstBaseline = seen.size === 0;
  const fresh: NewsArticle[] = [];

  for (const art of articles) {
    if (!seen.has(art.id)) {
      fresh.push(art);
      seen.add(art.id);
    }
  }

  // Always update seen set cleanly
  saveSeenArticleIds(seen);

  // On very first visit, establish baseline without spamming notifications for 200 existing stories
  if (isFirstBaseline || fresh.length === 0) {
    return [];
  }

  const followedSet = new Set(prefs.followedCategories);
  const normalizedKeywords = keywords.map((k) => ({
    raw: k,
    norm: normalizeArabic(k),
  })).filter((k) => k.norm.length >= 2);

  const created: AutoAlertItem[] = [];

  for (const art of fresh) {
    const isUrgent = prefs.importantEnabled && isImportantArticle(art);
    const inFollowedCategory = followedSet.has(art.category);
    const searchable = normalizeArabic(`${art.title} ${art.excerpt}`);
    const matchedKw = normalizedKeywords.find((k) => searchable.includes(k.norm));

    if (!isUrgent && !inFollowedCategory && !matchedKw) continue;

    let reason: AutoAlertReason = 'important';
    let bodyPrefix = 'خبر مهم وعاجل';
    if (isUrgent) {
      reason = 'important';
      bodyPrefix = `عاجل في قسم ${art.category}`;
    } else if (inFollowedCategory) {
      reason = 'category';
      bodyPrefix = `متابعة قسم ${art.category}`;
    } else if (matchedKw) {
      reason = 'keyword';
      bodyPrefix = `متابعة كلمة «${matchedKw.raw}»`;
    }

    created.push({
      id: `auto-${art.id}`,
      isAuto: true,
      reason,
      category: art.category,
      title: art.title,
      body: `${bodyPrefix} · ${art.source}${art.excerpt ? ` — ${art.excerpt.slice(0, 120)}` : ''}`,
      type: isUrgent ? 'breaking' : 'article',
      articleId: art.id,
      link: art.link,
      authorId: 'auto-system',
      createdAt: art.pubDate || new Date().toISOString(),
    });

    if (created.length >= 8) break;
  }

  return created;
}

export function evaluateMarketPulseForAlerts(
  snapshot: MarketPulseSnapshot,
  prefs: AlertPreferences,
): AutoAlertItem[] {
  if (typeof window === 'undefined') return [];

  const prev = safeReadJson<StoredMarketSnapshot | null>(LAST_MARKET_KEY, null);
  const usd = snapshot.rates.find((r) => r.code === 'USD')?.egp;
  const gold21 = snapshot.gold?.egp21;
  const weatherCode = snapshot.weather?.code;

  const nextStored: StoredMarketSnapshot = {
    cityId: snapshot.city.id,
    usd,
    gold21,
    weatherCode,
    updatedAt: Date.now(),
  };
  safeWriteJson(LAST_MARKET_KEY, nextStored);

  if (!prefs.marketEnabled || !prev) return [];

  const alerts: AutoAlertItem[] = [];
  const nowIso = new Date().toISOString();

  // USD shift >= 0.15 EGP
  if (typeof usd === 'number' && typeof prev.usd === 'number') {
    const diff = usd - prev.usd;
    if (Math.abs(diff) >= 0.15) {
      const dir = diff > 0 ? 'ارتفاع' : 'تراجع';
      alerts.push({
        id: `auto-usd-${Date.now()}`,
        isAuto: true,
        reason: 'market',
        category: 'اقتصاد وأعمال',
        title: `${dir} سعر الدولار الآن إلى ${usd.toFixed(2)} ج.م`,
        body: `تحرك بمقدار ${diff > 0 ? '+' : ''}${diff.toFixed(2)} ج.م مقارنة بآخر تحديث مباشر.`,
        type: 'announcement',
        articleId: '',
        link: '',
        authorId: 'auto-market',
        createdAt: nowIso,
      });
    }
  }

  // Gold 21K shift >= 20 EGP/g
  if (typeof gold21 === 'number' && typeof prev.gold21 === 'number') {
    const diff = gold21 - prev.gold21;
    if (Math.abs(diff) >= 20) {
      const dir = diff > 0 ? 'ارتفاع' : 'انخفاض';
      alerts.push({
        id: `auto-gold-${Date.now()}`,
        isAuto: true,
        reason: 'market',
        category: 'اقتصاد وأعمال',
        title: `${dir} سعر الذهب عيار 21 إلى ${gold21.toLocaleString('en-US')} ج.م/جم`,
        body: `تحرك بمقدار ${diff > 0 ? '+' : ''}${diff.toLocaleString('en-US')} ج.م مقارنة بآخر تحديث.`,
        type: 'announcement',
        articleId: '',
        link: '',
        authorId: 'auto-market',
        createdAt: nowIso,
      });
    }
  }

  // Rain or thunderstorm weather alert for same city
  if (
    snapshot.weather &&
    prev.cityId === snapshot.city.id &&
    typeof weatherCode === 'number' &&
    weatherCode >= 51 &&
    (typeof prev.weatherCode !== 'number' || prev.weatherCode < 51)
  ) {
    alerts.push({
      id: `auto-weather-${snapshot.city.id}-${Date.now()}`,
      isAuto: true,
      reason: 'market',
      category: 'منوعات وطقس',
      title: `تنبيه طقس في ${snapshot.city.nameAr}: ${snapshot.weather.labelAr}`,
      body: `درجة الحرارة الحالية ${snapshot.weather.tempC}°C والرياح ${snapshot.weather.windKmh} كم/س.`,
      type: 'breaking',
      articleId: '',
      link: '',
      authorId: 'auto-weather',
      createdAt: nowIso,
    });
  }

  return alerts;
}

export function playAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Autoplay blocked or Web Audio unsupported
  }
}

export function sendDeviceNotification(
  title: string,
  body: string,
  onClick?: () => void,
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const notif = new Notification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
    });
    if (onClick) {
      notif.onclick = () => {
        window.focus();
        onClick();
        notif.close();
      };
    }
  } catch {
    // Some iframe environments restrict Notification constructor
  }
}
