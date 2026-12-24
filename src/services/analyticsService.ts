import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { NewsArticle } from '../types';

export type InteractionType = 'visit' | 'view' | 'share' | 'bookmark' | 'comment' | 'login';
export type AuthMethodKind = 'google' | 'phone' | 'email' | 'quick' | 'guest';

export interface AnalyticsSummary {
  totalVisits: number;
  totalArticleViews: number;
  totalShares: number;
  totalBookmarks: number;
  totalComments: number;
}

export interface DailyAnalytics {
  date: string;
  visits: number;
  views: number;
  shares: number;
}

export interface ArticleStats {
  articleId: string;
  title: string;
  category: string;
  views: number;
  shares: number;
}

export interface RegisteredUserRow {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  photoURL: string;
  authMethod: string;
  updatedAt: unknown;
  lastSeenAt: unknown;
}

export interface InteractionLogRow {
  id: string;
  type: InteractionType;
  userId: string;
  userName: string;
  userContact: string;
  authMethod: AuthMethodKind;
  articleId: string;
  articleTitle: string;
  detail: string;
  visitorId: string;
  createdAt: unknown;
}

const VISIT_SESSION_KEY = 'moe-news-visit-counted';
const VISITOR_DEVICE_KEY = 'moe-news-visitor-id';
const LOCAL_PROFILE_KEY = 'moe-news-reader-profile';

function getTodayKeyCairo(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}

export function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'srv';
  try {
    let existing = localStorage.getItem(VISITOR_DEVICE_KEY);
    if (!existing) {
      existing = `v-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
      localStorage.setItem(VISITOR_DEVICE_KEY, existing);
    }
    return existing.slice(0, 64);
  } catch {
    return 'anon';
  }
}

function getCurrentActor(): {
  userId: string;
  userName: string;
  userContact: string;
  authMethod: AuthMethodKind;
} {
  const u = auth.currentUser;
  let cached: { displayName?: string; phone?: string; email?: string; authMethod?: AuthMethodKind } = {};
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch {
      // Ignore parse error
    }
  }

  if (!u) {
    return {
      userId: 'guest',
      userName: 'زائر غير مسجل',
      userContact: '',
      authMethod: 'guest',
    };
  }

  const rawEmail = u.email || cached.email || '';
  const cleanEmail = rawEmail.endsWith('@moe-news.app') ? '' : rawEmail;
  const phone = (cached.phone || '').trim();
  const detectedMethod: AuthMethodKind =
    cached.authMethod && cached.authMethod !== 'guest'
      ? cached.authMethod
      : u.isAnonymous
      ? 'quick'
      : rawEmail.endsWith('@moe-news.app')
      ? 'phone'
      : u.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : 'email';

  const displayName = (u.displayName || cached.displayName || cleanEmail || phone || 'قارئ مسجل')
    .trim()
    .slice(0, 120);

  return {
    userId: u.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'guest',
    userName: displayName || 'قارئ مسجل',
    userContact: (phone || cleanEmail).slice(0, 180),
    authMethod: detectedMethod,
  };
}

function createEventId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.slice(0, 128);
}

export async function logInteractionEvent(params: {
  type: InteractionType;
  articleId?: string;
  articleTitle?: string;
  detail?: string;
}): Promise<void> {
  const actor = getCurrentActor();
  const eventId = createEventId(params.type);
  try {
    await setDoc(doc(db, 'interactions', eventId), {
      type: params.type,
      userId: actor.userId,
      userName: actor.userName,
      userContact: actor.userContact,
      authMethod: actor.authMethod,
      articleId: (params.articleId || '').slice(0, 128),
      articleTitle: (params.articleTitle || '').slice(0, 240),
      detail: (params.detail || '').slice(0, 200),
      visitorId: getOrCreateVisitorId(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Interaction log warning:', err);
  }
}

export async function recordSiteVisit(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (sessionStorage.getItem(VISIT_SESSION_KEY) === '1') return;

  const today = getTodayKeyCairo();
  try {
    const results = await Promise.allSettled([
      setDoc(
        doc(db, 'analytics', 'summary'),
        {
          totalVisits: increment(1),
          totalArticleViews: increment(0),
          totalShares: increment(0),
          totalBookmarks: increment(0),
          totalComments: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      setDoc(
        doc(db, 'analytics_daily', today),
        {
          date: today,
          visits: increment(1),
          views: increment(0),
          shares: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      logInteractionEvent({
        type: 'visit',
        detail: window.location.pathname.startsWith('/news/') ? 'فتح رابط خبر مباشر' : 'زيارة الصفحة الرئيسية',
      }),
    ]);

    // Only mark session counted when counter write succeeds
    if (results[0].status === 'fulfilled') {
      sessionStorage.setItem(VISIT_SESSION_KEY, '1');
    }
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordArticleView(article: NewsArticle): Promise<void> {
  const today = getTodayKeyCairo();
  const safeId = article.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeId) return;

  try {
    await Promise.allSettled([
      setDoc(
        doc(db, 'analytics', 'summary'),
        {
          totalVisits: increment(0),
          totalArticleViews: increment(1),
          totalShares: increment(0),
          totalBookmarks: increment(0),
          totalComments: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      setDoc(
        doc(db, 'analytics_daily', today),
        {
          date: today,
          visits: increment(0),
          views: increment(1),
          shares: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      setDoc(
        doc(db, 'article_stats', safeId),
        {
          articleId: safeId,
          title: article.title.slice(0, 240),
          category: article.category.slice(0, 60),
          views: increment(1),
          shares: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      logInteractionEvent({
        type: 'view',
        articleId: safeId,
        articleTitle: article.title,
        detail: article.source,
      }),
    ]);
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordArticleShare(
  article: { id?: string; title: string; category?: string },
  channel = 'رابط عام',
): Promise<void> {
  const today = getTodayKeyCairo();
  const safeId = (article.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  try {
    const tasks: Array<Promise<unknown>> = [
      setDoc(
        doc(db, 'analytics', 'summary'),
        {
          totalVisits: increment(0),
          totalArticleViews: increment(0),
          totalShares: increment(1),
          totalBookmarks: increment(0),
          totalComments: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      setDoc(
        doc(db, 'analytics_daily', today),
        {
          date: today,
          visits: increment(0),
          views: increment(0),
          shares: increment(1),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      logInteractionEvent({
        type: 'share',
        articleId: safeId,
        articleTitle: article.title,
        detail: `مشاركة عبر: ${channel}`,
      }),
    ];

    if (safeId) {
      tasks.push(
        setDoc(
          doc(db, 'article_stats', safeId),
          {
            articleId: safeId,
            title: article.title.slice(0, 240),
            category: (article.category || 'أخبار الوزارة').slice(0, 60),
            views: increment(0),
            shares: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
      );
    }
    await Promise.allSettled(tasks);
  } catch {
    // Non-blocking telemetry
  }
}

export async function adjustBookmarkCounter(
  delta: 1 | -1,
  article?: { id?: string; title?: string },
): Promise<void> {
  try {
    const tasks: Array<Promise<unknown>> = [
      setDoc(
        doc(db, 'analytics', 'summary'),
        {
          totalVisits: increment(0),
          totalArticleViews: increment(0),
          totalShares: increment(0),
          totalBookmarks: increment(delta),
          totalComments: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
    ];
    if (delta === 1 && article?.title) {
      tasks.push(
        logInteractionEvent({
          type: 'bookmark',
          articleId: article.id || '',
          articleTitle: article.title,
          detail: 'حفظ الخبر في المفضلة',
        }),
      );
    }
    await Promise.allSettled(tasks);
  } catch {
    // Non-blocking
  }
}

export async function adjustCommentCounter(
  delta: 1 | -1,
  article?: { id?: string; title?: string; textPreview?: string },
): Promise<void> {
  try {
    const tasks: Array<Promise<unknown>> = [
      setDoc(
        doc(db, 'analytics', 'summary'),
        {
          totalVisits: increment(0),
          totalArticleViews: increment(0),
          totalShares: increment(0),
          totalBookmarks: increment(0),
          totalComments: increment(delta),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
    ];
    if (delta === 1 && article?.title) {
      tasks.push(
        logInteractionEvent({
          type: 'comment',
          articleId: article.id || '',
          articleTitle: article.title,
          detail: (article.textPreview || '').slice(0, 120),
        }),
      );
    }
    await Promise.allSettled(tasks);
  } catch {
    // Non-blocking
  }
}

export async function fetchAnalyticsDashboardData(): Promise<{
  summary: AnalyticsSummary;
  daily: DailyAnalytics[];
  topArticles: ArticleStats[];
}> {
  const emptySummary: AnalyticsSummary = {
    totalVisits: 0,
    totalArticleViews: 0,
    totalShares: 0,
    totalBookmarks: 0,
    totalComments: 0,
  };

  try {
    const [sumSnap, dailySnap, topSnap] = await Promise.all([
      getDoc(doc(db, 'analytics', 'summary')),
      getDocs(query(collection(db, 'analytics_daily'), limit(30))),
      getDocs(query(collection(db, 'article_stats'), limit(50))),
    ]);

    const summary = sumSnap.exists()
      ? {
          totalVisits: Number(sumSnap.data().totalVisits || 0),
          totalArticleViews: Number(sumSnap.data().totalArticleViews || 0),
          totalShares: Number(sumSnap.data().totalShares || 0),
          totalBookmarks: Number(sumSnap.data().totalBookmarks || 0),
          totalComments: Number(sumSnap.data().totalComments || 0),
        }
      : emptySummary;

    const daily = dailySnap.docs
      .map((d) => ({
        date: String(d.data().date || d.id),
        visits: Number(d.data().visits || 0),
        views: Number(d.data().views || 0),
        shares: Number(d.data().shares || 0),
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    const topArticles = topSnap.docs
      .map((d) => ({
        articleId: String(d.data().articleId || d.id),
        title: String(d.data().title || ''),
        category: String(d.data().category || 'أخبار الوزارة'),
        views: Number(d.data().views || 0),
        shares: Number(d.data().shares || 0),
      }))
      .sort((a, b) => b.views + b.shares * 2 - (a.views + a.shares * 2))
      .slice(0, 10);

    return { summary, daily, topArticles };
  } catch (err) {
    console.warn('Could not load analytics data:', err);
    return { summary: emptySummary, daily: [], topArticles: [] };
  }
}

export async function fetchUsersDirectoryForAdmin(): Promise<RegisteredUserRow[]> {
  const snap = await getDocs(query(collection(db, 'users'), limit(150)));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'قارئ'),
        email: String(data.email || ''),
        phone: String(data.phone || ''),
        photoURL: String(data.photoURL || ''),
        authMethod: String(data.authMethod || ''),
        updatedAt: data.updatedAt,
        lastSeenAt: data.lastSeenAt || data.updatedAt,
      };
    })
    .sort((a, b) => {
      const tA = (a.lastSeenAt as { toMillis?: () => number })?.toMillis?.() || 0;
      const tB = (b.lastSeenAt as { toMillis?: () => number })?.toMillis?.() || 0;
      return tB - tA;
    });
}

export async function fetchInteractionsForAdmin(): Promise<InteractionLogRow[]> {
  try {
    const q = query(
      collection(db, 'interactions'),
      orderBy('createdAt', 'desc'),
      limit(120),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        type: (data.type || 'visit') as InteractionType,
        userId: String(data.userId || 'guest'),
        userName: String(data.userName || 'زائر غير مسجل'),
        userContact: String(data.userContact || ''),
        authMethod: (data.authMethod || 'guest') as AuthMethodKind,
        articleId: String(data.articleId || ''),
        articleTitle: String(data.articleTitle || ''),
        detail: String(data.detail || ''),
        visitorId: String(data.visitorId || ''),
        createdAt: data.createdAt,
      };
    });
  } catch {
    // Fallback without orderBy if index not ready yet
    const snap = await getDocs(query(collection(db, 'interactions'), limit(120)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          type: (data.type || 'visit') as InteractionType,
          userId: String(data.userId || 'guest'),
          userName: String(data.userName || 'زائر غير مسجل'),
          userContact: String(data.userContact || ''),
          authMethod: (data.authMethod || 'guest') as AuthMethodKind,
          articleId: String(data.articleId || ''),
          articleTitle: String(data.articleTitle || ''),
          detail: String(data.detail || ''),
          visitorId: String(data.visitorId || ''),
          createdAt: data.createdAt,
        };
      })
      .sort((a, b) => {
        const tA = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        const tB = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        return tB - tA;
      });
  }
}
