import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { ArticleModal } from './components/ArticleModal';
import { BookmarksDrawer } from './components/BookmarksDrawer';
import { Header } from './components/Header';
import { HeroCarousel } from './components/HeroCarousel';
import { NewsImage } from './components/NewsImage';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { PublishNewsModal } from './components/PublishNewsModal';
import { ShareButtons } from './components/ShareButtons';
import { useAuth } from './contexts/AuthContext';
import initialNewsData from './data/initialNews.json';
import {
  buildArticleSearchText,
  formatArabicToday,
  formatRelativeArabic,
  timestampToIso,
} from './lib/newsUtils';
import {
  addUserBookmark,
  DEFAULT_PORTAL_SETTINGS,
  deleteNotification,
  fetchPortalSettings,
  fetchPublishedCustomArticles,
  fetchUserBookmarks,
  removeUserBookmark,
  subscribeNotifications,
} from './services/firestoreService';
import {
  BookmarkItem,
  NEWS_CATEGORIES,
  NewsArticle,
  NotificationItem,
  PortalSettings,
} from './types';

const INITIAL_FEED = initialNewsData as NewsArticle[];
const QUICK_TOPICS = ['الثانوية العامة', 'البكالوريا', 'المعلمين', 'امتحانات', 'المدارس الخاصة', 'STEM'];
const CATEGORY_COLORS: Record<string, string> = {
  'امتحانات': '#d6202b',
  'المعلمون والوظائف': '#0b6b4f',
  'البكالوريا والثانوية': '#6d28d9',
  'مدارس ومصروفات': '#b45309',
  'قرارات وبيانات': '#0f4c81',
  'أنشطة وفعاليات': '#a3316b',
  'أخبار الوزارة': '#334155',
};

const READ_NOTIF_KEY = 'moe-news-last-read-notif';
const THEME_KEY = 'moe-news-theme';

export default function App() {
  const { user, authReady, isAdmin, authError, signInWithGoogle, clearAuthError } = useAuth();

  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(THEME_KEY) === 'dark';
  });

  const [rssArticles, setRssArticles] = useState<NewsArticle[]>(INITIAL_FEED);
  const [customArticles, setCustomArticles] = useState<NewsArticle[]>([]);
  const [settings, setSettings] = useState<PortalSettings>(DEFAULT_PORTAL_SETTINGS);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [lastReadNotifAt, setLastReadNotifAt] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return Number(localStorage.getItem(READ_NOTIF_KEY) || 0);
  });
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'granted';
  });
  const seenNotifIdsRef = useRef<Set<string> | null>(null);

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [tickerIdx, setTickerIdx] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [bookmarksOpen, setBookmarksOpen] = useState<boolean>(false);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [publishOpen, setPublishOpen] = useState<boolean>(false);
  const [adminOpen, setAdminOpen] = useState<boolean>(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'settings' | 'notifications' | 'curate' | 'publish' | 'moderation'>('settings');

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem(THEME_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_KEY, 'light');
    }
  }, [dark]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const loadLiveFeed = useCallback(
    async (force = false) => {
      if (force) setRefreshing(true);
      try {
        const resp = await fetch(`/api/live-news${force ? '?refresh=1' : ''}`);
        if (resp.ok) {
          const json = await resp.json();
          if (Array.isArray(json.articles) && json.articles.length > 0) {
            setRssArticles(json.articles as NewsArticle[]);
            if (force) showToast('تم تحديث الأخبار بنجاح.');
          }
        }
      } catch {
        if (force) showToast('تعذر الاتصال بالخادم، يتم عرض آخر نسخة محفوظة.');
      } finally {
        if (force) setRefreshing(false);
      }
    },
    [showToast],
  );

  const loadFirestorePublic = useCallback(async () => {
    const [portalCfg, publishedCustom] = await Promise.all([
      fetchPortalSettings(),
      fetchPublishedCustomArticles(),
    ]);
    setSettings(portalCfg);
    setCustomArticles(publishedCustom);
  }, []);

  useEffect(() => {
    loadLiveFeed(false);
    loadFirestorePublic();
  }, [loadLiveFeed, loadFirestorePublic]);

  // Real-time notifications listener
  useEffect(() => {
    const unsub = subscribeNotifications((items) => {
      setNotifications(items);
      if (seenNotifIdsRef.current === null) {
        seenNotifIdsRef.current = new Set(items.map((n) => n.id));
        return;
      }
      const newest = items.find((n) => !seenNotifIdsRef.current?.has(n.id));
      for (const n of items) seenNotifIdsRef.current.add(n.id);
      if (newest) {
        showToast(`إشعار جديد: ${newest.title}`);
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(newest.title, { body: newest.body || 'أخبار التعليم' });
          } catch {
            // iframe may restrict Notification constructor
          }
        }
      }
    });
    return unsub;
  }, [showToast]);

  // User bookmarks
  useEffect(() => {
    if (!authReady || !user) {
      setBookmarks([]);
      return;
    }
    fetchUserBookmarks(user.uid)
      .then(setBookmarks)
      .catch(() => setBookmarks([]));
  }, [authReady, user]);

  const allCombinedArticles = useMemo(() => {
    const byId = new Map<string, NewsArticle>();
    for (const art of customArticles) byId.set(art.id, art);
    for (const art of rssArticles) {
      if (!byId.has(art.id)) byId.set(art.id, art);
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime(),
    );
  }, [customArticles, rssArticles]);

  const visibleArticles = useMemo(() => {
    const hiddenSet = new Set(settings.hiddenIds);
    const pinnedSet = new Set(settings.pinnedIds);
    const filtered = allCombinedArticles.filter((a) => !hiddenSet.has(a.id));

    return filtered.sort((a, b) => {
      const aPinned = Boolean(a.isPinned) || pinnedSet.has(a.id);
      const bPinned = Boolean(b.isPinned) || pinnedSet.has(b.id);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      return new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
    });
  }, [allCombinedArticles, settings.hiddenIds, settings.pinnedIds]);

  const breakingHeadlines = useMemo(() => {
    if (settings.breaking.length > 0) return settings.breaking;
    const flagged = customArticles.filter((a) => a.isBreaking).map((a) => a.title);
    if (flagged.length > 0) return flagged.slice(0, 5);
    return visibleArticles.slice(0, 5).map((a) => a.title);
  }, [settings.breaking, customArticles, visibleArticles]);

  // Rotate ticker headline cleanly
  useEffect(() => {
    if (breakingHeadlines.length <= 1) return;
    const timer = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % breakingHeadlines.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [breakingHeadlines.length]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => new Date(timestampToIso(n.createdAt)).getTime() > lastReadNotifAt).length;
  }, [notifications, lastReadNotifAt]);

  const handleMarkAllRead = useCallback(() => {
    const now = Date.now();
    setLastReadNotifAt(now);
    localStorage.setItem(READ_NOTIF_KEY, String(now));
  }, []);

  const handleEnableBrowserAlerts = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setBrowserAlertsEnabled(true);
        showToast('تم تفعيل تنبيهات المتصفح بنجاح.');
      } else {
        showToast('يمكنك متابعة كل التنبيهات من أيقونة الجرس بالموقع.');
      }
    } catch {
      showToast('التنبيهات داخل الموقع مفعّلة تلقائياً.');
    }
  }, [showToast]);

  const handleOpenNotification = useCallback(
    (item: NotificationItem) => {
      setNotificationsOpen(false);
      handleMarkAllRead();
      if (item.articleId) {
        const found = allCombinedArticles.find((a) => a.id === item.articleId);
        if (found) {
          setSelectedArticle(found);
          return;
        }
      }
      if (item.link) {
        window.open(item.link, '_blank', 'noopener,noreferrer');
        return;
      }
      setActiveCategory('all');
      setSearchQuery(item.title.split(' ').slice(0, 3).join(' '));
    },
    [allCombinedArticles, handleMarkAllRead],
  );

  const bookmarkedIdSet = useMemo(() => new Set(bookmarks.map((b) => b.articleId)), [bookmarks]);
  const pinnedSet = useMemo(() => new Set(settings.pinnedIds), [settings.pinnedIds]);

  const handleToggleBookmark = useCallback(
    async (article: NewsArticle) => {
      if (!user) {
        await signInWithGoogle();
        return;
      }
      if (bookmarkedIdSet.has(article.id)) {
        try {
          await removeUserBookmark(user.uid, article.id);
          setBookmarks((prev) => prev.filter((b) => b.articleId !== article.id));
          showToast('تمت إزالة الخبر من المحفوظات.');
        } catch {
          showToast('تعذر إزالة الخبر.');
        }
      } else {
        try {
          await addUserBookmark(user.uid, article);
          setBookmarks((prev) => [
            {
              articleId: article.id,
              userId: user.uid,
              title: article.title,
              source: article.source,
              category: article.category,
              link: article.link,
              image: article.image,
              excerpt: article.excerpt,
              pubDate: article.pubDate,
            },
            ...prev,
          ]);
          showToast('تم حفظ الخبر في حسابك.');
        } catch {
          showToast('تعذر حفظ الخبر، تأكد من تفعيل حسابك.');
        }
      }
    },
    [user, bookmarkedIdSet, signInWithGoogle, showToast],
  );

  const handleRemoveBookmark = useCallback(
    async (articleId: string) => {
      if (!user) return;
      try {
        await removeUserBookmark(user.uid, articleId);
        setBookmarks((prev) => prev.filter((b) => b.articleId !== articleId));
      } catch {
        showToast('تعذر إزالة الخبر.');
      }
    },
    [user, showToast],
  );

  const handleOpenBookmark = useCallback(
    (item: BookmarkItem) => {
      setBookmarksOpen(false);
      const match = allCombinedArticles.find((a) => a.id === item.articleId);
      if (match) {
        setSelectedArticle(match);
      } else {
        setSelectedArticle({
          id: item.articleId,
          title: item.title,
          source: item.source,
          category: item.category,
          link: item.link,
          image: item.image,
          excerpt: item.excerpt,
          pubDate: item.pubDate,
          isCustom: false,
        });
      }
    },
    [allCombinedArticles],
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleArticles.filter((art) => {
      if (activeCategory !== 'all' && art.category !== activeCategory) return false;
      if (!q) return true;
      return buildArticleSearchText(art).includes(q);
    });
  }, [visibleArticles, activeCategory, searchQuery]);

  const isHomeOverview = activeCategory === 'all' && !searchQuery.trim();
  const heroSlides = useMemo(() => visibleArticles.slice(0, 5), [visibleArticles]);
  const trendingList = useMemo(() => visibleArticles.slice(5, 10), [visibleArticles]);

  const categorySections = useMemo(() => {
    if (!isHomeOverview) return [];
    return NEWS_CATEGORIES.map((cat) => ({
      name: cat,
      color: CATEGORY_COLORS[cat] || '#d6202b',
      items: visibleArticles.filter((a) => a.category === cat),
    })).filter((s) => s.items.length > 0);
  }, [isHomeOverview, visibleArticles]);

  const activeHeadline = breakingHeadlines[tickerIdx % Math.max(1, breakingHeadlines.length)] || '';

  return (
    <div className="min-h-screen bg-[#f5f6f8] dark:bg-[#0b0e14] text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      <Header
        portalTitle={settings.portalTitle}
        activeCategory={activeCategory}
        bookmarkCount={bookmarks.length}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          setSearchQuery('');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenBookmarks={() => setBookmarksOpen(true)}
        onOpenAdmin={() => {
          setAdminInitialTab('settings');
          setAdminOpen(true);
        }}
      />

      {/* Breaking News Rotating Ticker */}
      {breakingHeadlines.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-md bg-accent text-white text-[11px] font-extrabold shrink-0 whitespace-nowrap">
              عاجل
            </span>
            <button
              key={`${tickerIdx}-${activeHeadline.slice(0, 12)}`}
              type="button"
              onClick={() => {
                const match = visibleArticles.find((a) => a.title === activeHeadline);
                if (match) setSelectedArticle(match);
                else setSearchQuery(activeHeadline.split(' ').slice(0, 3).join(' '));
              }}
              className="flex-1 min-w-0 text-right text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-200 hover:text-accent truncate cursor-pointer animate-slide-in"
            >
              {activeHeadline}
            </button>
            {breakingHeadlines.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setTickerIdx((prev) => (prev - 1 + breakingHeadlines.length) % breakingHeadlines.length)
                  }
                  className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="الخبر العاجل السابق"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTickerIdx((prev) => (prev + 1) % breakingHeadlines.length)}
                  className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="الخبر العاجل التالي"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-8">
        {/* Auth error banner */}
        {authError && (
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm font-bold text-accent">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Newsroom Utility & Action Toolbar */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في أخبار التعليم والقرارات..."
                className="w-full h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-accent focus:bg-white dark:focus:bg-slate-900 pr-10 pl-9 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
              {formatArabicToday()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(true);
                handleMarkAllRead();
              }}
              className="relative h-10 px-3 inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition-colors cursor-pointer"
              title="الإشعارات"
            >
              <Bell className="w-4 h-4 text-accent" />
              <span className="hidden sm:inline">الإشعارات</span>
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Bookmarks */}
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  signInWithGoogle();
                } else {
                  setBookmarksOpen(true);
                }
              }}
              className="h-10 px-3 inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition-colors cursor-pointer"
              title="الأخبار المحفوظة"
            >
              <Bookmark className="w-4 h-4" />
              <span className="hidden sm:inline">المحفوظات</span>
              {bookmarks.length > 0 && (
                <span className="text-[11px] text-slate-500 dark:text-slate-300 tabular-nums">
                  ({bookmarks.length})
                </span>
              )}
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title={dark ? 'الوضع النهاري' : 'الوضع الليلي'}
              aria-label={dark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Refresh */}
            <button
              type="button"
              onClick={() => {
                loadLiveFeed(true);
                loadFirestorePublic();
              }}
              disabled={refreshing}
              className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-60"
              title="تحديث الأخبار"
              aria-label="تحديث الأخبار"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            {/* Owner Quick Actions */}
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setPublishOpen(true)}
                  className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>نشر خبر</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminInitialTab('settings');
                    setAdminOpen(true);
                  }}
                  className="h-10 px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>الإدارة</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Home Overview: Flagship Carousel + Trending Sidebar */}
        {isHomeOverview && heroSlides.length > 0 && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8">
              <HeroCarousel
                slides={heroSlides}
                pinnedSet={pinnedSet}
                onSelectArticle={setSelectedArticle}
              />
            </div>

            <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-accent inline-block" />
                  أحدث النشرات
                </h2>
                <span className="text-xs font-semibold text-slate-400 tabular-nums">
                  {visibleArticles.length} خبر
                </span>
              </div>

              <ol className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 flex flex-col justify-between">
                {trendingList.map((story, idx) => (
                  <li key={story.id} className="py-3 first:pt-1 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setSelectedArticle(story)}
                      className="flex items-start gap-3.5 text-right w-full group cursor-pointer"
                    >
                      <span className="font-display text-xl font-extrabold text-slate-300 dark:text-slate-600 group-hover:text-accent transition-colors tabular-nums leading-none pt-1">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-accent transition-colors leading-snug line-clamp-2">
                          {story.title}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {story.category} · <span className="tabular-nums">{formatRelativeArabic(story.pubDate)}</span>
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ol>
            </aside>
          </section>
        )}

        {/* Quick Topic Filters Bar */}
        <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setSearchQuery('');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeCategory === 'all' && !searchQuery
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-accent hover:text-accent'
            }`}
          >
            كل الأخبار
          </button>
          {NEWS_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeCategory === cat
                  ? 'bg-accent text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-accent hover:text-accent'
              }`}
            >
              {cat}
            </button>
          ))}
          <span className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setSearchQuery(topic);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800 hover:text-accent whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              #{topic}
            </button>
          ))}
        </section>

        {/* Home Mode: Structured Category Magazine Sections */}
        {isHomeOverview ? (
          <div className="space-y-10">
            {categorySections.map((sec) => (
              <section key={sec.name} className="space-y-4">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-1.5 h-6 rounded-full inline-block"
                      style={{ backgroundColor: sec.color }}
                    />
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                      {sec.name}
                    </h2>
                    <span className="text-xs font-semibold text-slate-400 tabular-nums">
                      ({sec.items.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory(sec.name);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-accent cursor-pointer transition-colors"
                  >
                    <span>عرض القسم</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {sec.items.slice(0, 4).map((art) => (
                    <NewsCard
                      key={art.id}
                      article={art}
                      saved={bookmarkedIdSet.has(art.id)}
                      onOpen={setSelectedArticle}
                      onToggleBookmark={handleToggleBookmark}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* Filtered Category / Search Results View */
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                {searchQuery.trim()
                  ? `نتائج البحث عن: "${searchQuery.trim()}"`
                  : activeCategory}
              </h2>
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                {filteredArticles.length} خبر
              </span>
            </div>

            {filteredArticles.length === 0 ? (
              <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
                <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  لا توجد أخبار مطابقة
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  جرّب كلمة بحث مختلفة أو تصفح كل الأقسام.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-accent rounded-xl hover:bg-accent-dark cursor-pointer"
                >
                  عرض الرئيسية
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredArticles.map((art) => (
                  <NewsCard
                    key={art.id}
                    article={art}
                    saved={bookmarkedIdSet.has(art.id)}
                    onOpen={setSelectedArticle}
                    onToggleBookmark={handleToggleBookmark}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              {settings.portalTitle}
            </span>
            <span aria-hidden="true">·</span>
            <span>إعداد وإشراف: {settings.credit}</span>
          </div>
          <div className="flex items-center gap-5 text-xs font-bold">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setPublishOpen(true)}
                  className="text-accent hover:underline cursor-pointer"
                >
                  نشر خبر
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminInitialTab('notifications');
                    setAdminOpen(true);
                  }}
                  className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  إرسال إشعار
                </button>
              </>
            )}
            <a
              href="https://github.com/alherbawy550-a11y/moe-news"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              مستودع المشروع
            </a>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ArticleModal
        article={selectedArticle}
        isBookmarked={selectedArticle ? bookmarkedIdSet.has(selectedArticle.id) : false}
        onToggleBookmark={handleToggleBookmark}
        onClose={() => setSelectedArticle(null)}
      />

      <BookmarksDrawer
        open={bookmarksOpen}
        bookmarks={bookmarks}
        onClose={() => setBookmarksOpen(false)}
        onRemove={handleRemoveBookmark}
        onOpenBookmark={handleOpenBookmark}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        notifications={notifications}
        lastReadAt={lastReadNotifAt}
        isAdmin={isAdmin}
        browserAlertsEnabled={browserAlertsEnabled}
        onEnableBrowserAlerts={handleEnableBrowserAlerts}
        onMarkAllRead={handleMarkAllRead}
        onOpenNotification={handleOpenNotification}
        onDeleteNotification={(id) => {
          deleteNotification(id).catch(() => showToast('تعذر حذف الإشعار.'));
        }}
        onOpenSendNew={() => {
          setAdminInitialTab('notifications');
          setAdminOpen(true);
        }}
        onClose={() => setNotificationsOpen(false)}
      />

      <PublishNewsModal
        open={publishOpen}
        settings={settings}
        onClose={() => setPublishOpen(false)}
        onPublished={(msg) => {
          showToast(msg);
          loadFirestorePublic();
        }}
      />

      <AdminDashboard
        open={adminOpen}
        initialTab={adminInitialTab}
        feedArticles={allCombinedArticles}
        settings={settings}
        notifications={notifications}
        onClose={() => setAdminOpen(false)}
        onDataChanged={loadFirestorePublic}
      />

      {/* Live Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-bold shadow-2xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
}

interface NewsCardProps {
  article: NewsArticle;
  saved: boolean;
  onOpen: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
}

function NewsCard({ article, saved, onOpen, onToggleBookmark }: NewsCardProps) {
  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between group hover:shadow-lg hover:border-slate-300 dark:hover:border-slate-700 transition-all">
      <div>
        <button
          type="button"
          onClick={() => onOpen(article)}
          className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden block w-full relative cursor-pointer"
        >
          <NewsImage
            src={article.image}
            alt={article.title}
            category={article.category}
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
          />
          {article.isBreaking && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-accent text-white text-[10px] font-extrabold shadow">
              عاجل
            </span>
          )}
        </button>

        <div className="p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="truncate max-w-[120px]">{article.source}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{formatRelativeArabic(article.pubDate)}</span>
          </div>

          <h3 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
            <button
              type="button"
              onClick={() => onOpen(article)}
              className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-3"
            >
              {article.title}
            </button>
          </h3>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <ShareButtons title={article.title} url={article.link} compact />
        <button
          type="button"
          onClick={() => onToggleBookmark(article)}
          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
            saved
              ? 'text-accent bg-red-50 dark:bg-red-950/50'
              : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
          title={saved ? 'إزالة من المحفوظات' : 'حفظ الخبر'}
        >
          <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
        </button>
      </div>
    </article>
  );
}
