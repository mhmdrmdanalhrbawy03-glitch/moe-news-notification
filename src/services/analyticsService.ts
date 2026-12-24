import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { NewsArticle } from '../types';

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

const VISIT_SESSION_KEY = 'moe-news-visit-counted';

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function recordSiteVisit(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (sessionStorage.getItem(VISIT_SESSION_KEY) === '1') return;
  sessionStorage.setItem(VISIT_SESSION_KEY, '1');

  const today = getTodayKey();
  try {
    await Promise.allSettled([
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
    ]);
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordArticleView(article: NewsArticle): Promise<void> {
  const today = getTodayKey();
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
    ]);
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordArticleShare(article: { id?: string; title: string; category?: string }): Promise<void> {
  const today = getTodayKey();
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

export async function adjustBookmarkCounter(delta: 1 | -1): Promise<void> {
  try {
    await setDoc(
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
    );
  } catch {
    // Non-blocking
  }
}

export async function adjustCommentCounter(delta: 1 | -1): Promise<void> {
  try {
    await setDoc(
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
    );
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
