import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, BellRing, WifiOff, X } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { AudioBriefingBar } from './components/home/AudioBriefingBar';
import { HomePage } from './components/home/HomePage';
import { MarketPulseSnapshot } from './components/home/MarketShareModal';
import { BreakingBar } from './components/layout/BreakingBar';
import { Footer } from './components/layout/Footer';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Navbar } from './components/layout/Navbar';
import { ArticleReader } from './components/news/ArticleReader';
import { AdminSection, AdminWorkspace } from './components/pages/AdminWorkspace';
import { ExplorePage } from './components/pages/ExplorePage';
import {
  AboutPage,
  ContactPage,
  DeveloperPage,
  PrivacyPage,
  TermsPage,
} from './components/pages/InfoPages';
import { NotificationsPage } from './components/pages/NotificationsPage';
import { SavedPage } from './components/pages/SavedPage';
import { PublishNewsModal } from './components/PublishNewsModal';
import { SearchModal } from './components/SearchModal';
import { useAuth } from './contexts/AuthContext';
import initialNewsData from './data/initialNews.json';
import {
  AlertPreferences,
  AutoAlertItem,
  clearAutoAlerts,
  evaluateMarketPulseForAlerts,
  evaluateNewArticlesForAlerts,
  playAlertChime,
  readAlertPrefs,
  readAutoAlerts,
  readFollowedKeywords,
  saveAlertPrefs,
  saveAutoAlerts,
  sendDeviceNotification,
} from './lib/autoAlertEngine';
import { AppPage } from './lib/categoryMeta';
import { timestampToIso } from './lib/newsUtils';
import {
  clearReadingHistory,
  HistoryEntry,
  readReadingHistory,
  recordReadingHistory,
} from './lib/readingHistory';
import { extractArticleIdFromLocation, setArticleUrlInHistory } from './lib/shareUtils';
import {
  adjustBookmarkCounter,
  recordArticleView,
  recordSiteVisit,
} from './services/analyticsService';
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
import { BookmarkItem, NewsArticle, NotificationItem, PortalSettings } from './types';

const INITIAL_FEED = initialNewsData as NewsArticle[];
const READ_NOTIF_KEY = 'moe-news-last-read-notif';
const THEME_KEY = 'moe-news-theme';

const GUEST_BOOKMARKS_KEY = 'moe-news-guest-bookmarks';

function readGuestBookmarks(): BookmarkItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GUEST_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BookmarkItem[]) : [];
  } catch {
    return [];
  }
}

function saveGuestBookmarks(items: BookmarkItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const { user, authReady, isAdmin, authError, clearAuthError } = useAuth();

  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(THEME_KEY) === 'dark';
  });

  const [activePage, setActivePage] = useState<AppPage>(() => {
    if (typeof window === 'undefined') return 'home';
    const path = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (path === 'about' || path === 'privacy' || path === 'terms' || path === 'developer' || path === 'contact') {
      return path;
    }
    return 'home';
  });
  const [exploreCategory, setExploreCategory] = useState<string>('all');
  const [exploreQuery, setExploreQuery] = useState<string>('');
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSection>('overview');

  const [rssArticles, setRssArticles] = useState<NewsArticle[]>(INITIAL_FEED);
  const [customArticles, setCustomArticles] = useState<NewsArticle[]>([]);
  const [settings, setSettings] = useState<PortalSettings>(DEFAULT_PORTAL_SETTINGS);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [autoAlerts, setAutoAlerts] = useState<AutoAlertItem[]>(() => readAutoAlerts());
  const [alertPrefs, setAlertPrefs] = useState<AlertPreferences>(() => readAlertPrefs());
  const alertPrefsRef = useRef<AlertPreferences>(alertPrefs);
  alertPrefsRef.current = alertPrefs;
  const [activeAlertBanner, setActiveAlertBanner] = useState<AutoAlertItem | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const [lastReadNotifAt, setLastReadNotifAt] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return Number(localStorage.getItem(READ_NOTIF_KEY) || 0);
  });
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'granted';
  });
  const seenNotifIdsRef = useRef<Set<string> | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [quickPublishOpen, setQuickPublishOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [audioBriefingOpen, setAudioBriefingOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [readingHistory, setReadingHistory] = useState<HistoryEntry[]>(() => readReadingHistory());
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 500);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for instant search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

  const pushAutoAlerts = useCallback(
    (incoming: AutoAlertItem[], sourceArticles?: NewsArticle[]) => {
      if (incoming.length === 0) return;
      setAutoAlerts((prev) => {
        const existingIds = new Set(prev.map((x) => x.id));
        const unique = incoming.filter((x) => !existingIds.has(x.id));
        if (unique.length === 0) return prev;
        const merged = [...unique, ...prev].slice(0, 60);
        saveAutoAlerts(merged);
        return merged;
      });

      const newest = incoming[0];
      if (alertPrefsRef.current.soundEnabled) playAlertChime();
      setActiveAlertBanner(newest);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setActiveAlertBanner(null), 6500);

      sendDeviceNotification(newest.title, newest.body || 'إشعار تلقائي من بوابة الأخبار', () => {
        if (newest.articleId && sourceArticles) {
          const match = sourceArticles.find((a) => a.id === newest.articleId);
          if (match) {
            setSelectedArticle(match);
            setArticleUrlInHistory(match.id);
          }
        }
      });
    },
    [],
  );

  const loadLiveFeed = useCallback(
    async (force = false, silent = false) => {
      if (force && !silent) setRefreshing(true);
      try {
        const resp = await fetch(`/api/live-news${force ? '?refresh=1' : ''}`);
        if (resp.ok) {
          const json = await resp.json();
          if (Array.isArray(json.articles) && json.articles.length > 0) {
            const incomingArticles = json.articles as NewsArticle[];
            setRssArticles(incomingArticles);
            setLastSyncedAt(Date.now());
            const detected = evaluateNewArticlesForAlerts(
              incomingArticles,
              alertPrefsRef.current,
              readFollowedKeywords(),
            );
            if (detected.length > 0) {
              pushAutoAlerts(detected, incomingArticles);
            }
            if (force && !silent) {
              showToast(
                detected.length > 0
                  ? `تم تحديث الأخبار (${detected.length} تنبيه جديد).`
                  : 'تم تحديث الأخبار بنجاح.',
              );
            }
          }
        }
      } catch {
        if (force && !silent) showToast('تعذر الاتصال بالخادم، يتم عرض آخر نسخة محفوظة.');
      } finally {
        if (force && !silent) setRefreshing(false);
      }
    },
    [pushAutoAlerts, showToast],
  );

  const handleMarketPulseUpdate = useCallback(
    (snapshot: MarketPulseSnapshot) => {
      const detected = evaluateMarketPulseForAlerts(snapshot, alertPrefsRef.current);
      if (detected.length > 0) {
        pushAutoAlerts(detected);
      }
    },
    [pushAutoAlerts],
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
    void recordSiteVisit();
    loadLiveFeed(false);
    loadFirestorePublic();
    // Auto-sync live news from Egyptian sources every 2 minutes
    const interval = setInterval(() => {
      loadLiveFeed(true, true);
    }, 120000);
    return () => clearInterval(interval);
  }, [loadLiveFeed, loadFirestorePublic]);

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
        if (alertPrefsRef.current.soundEnabled) playAlertChime();
        sendDeviceNotification(newest.title, newest.body || 'بوابة الأخبار');
      }
    });
    return unsub;
  }, [showToast]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setBookmarks(readGuestBookmarks());
      return;
    }
    fetchUserBookmarks(user.uid)
      .then((cloud) => setBookmarks(cloud))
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
    return allCombinedArticles
      .filter((a) => !hiddenSet.has(a.id))
      .sort((a, b) => {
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

  const pinnedSet = useMemo(() => new Set(settings.pinnedIds), [settings.pinnedIds]);
  const bookmarkedIdSet = useMemo(() => new Set(bookmarks.map((b) => b.articleId)), [bookmarks]);

  const combinedNotifications = useMemo(() => {
    const merged = [...autoAlerts, ...notifications];
    merged.sort(
      (a, b) => new Date(timestampToIso(b.createdAt)).getTime() - new Date(timestampToIso(a.createdAt)).getTime(),
    );
    return merged;
  }, [autoAlerts, notifications]);

  const unreadNotifCount = useMemo(
    () => combinedNotifications.filter((n) => new Date(timestampToIso(n.createdAt)).getTime() > lastReadNotifAt).length,
    [combinedNotifications, lastReadNotifAt],
  );

  const handleMarkAllRead = useCallback(() => {
    const now = Date.now();
    setLastReadNotifAt(now);
    localStorage.setItem(READ_NOTIF_KEY, String(now));
  }, []);

  const handleOpenArticle = useCallback((article: NewsArticle) => {
    setSelectedArticle(article);
    setArticleUrlInHistory(article.id);
    setReadingHistory(recordReadingHistory(article));
    void recordArticleView(article);
  }, []);

  const handleClearHistory = useCallback(() => {
    clearReadingHistory();
    setReadingHistory([]);
    showToast('تم مسح سجل القراءة.');
  }, [showToast]);

  const handleCloseArticle = useCallback(() => {
    setSelectedArticle(null);
    setArticleUrlInHistory(null);
  }, []);

  // Auto-open shared article deep link (/news/:id or ?article=:id)
  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    const linkedId = extractArticleIdFromLocation();
    if (!linkedId) {
      deepLinkHandledRef.current = true;
      return;
    }
    const found = allCombinedArticles.find((a) => a.id === linkedId);
    if (found) {
      deepLinkHandledRef.current = true;
      handleOpenArticle(found);
      return;
    }
    // Ask server cache / published Firestore articles if not in initial snapshot
    let cancelled = false;
    fetch(`/api/article-by-id/${encodeURIComponent(linkedId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.article || deepLinkHandledRef.current) return;
        deepLinkHandledRef.current = true;
        handleOpenArticle(json.article as NewsArticle);
      })
      .catch(() => {
        // Will retry once live feed / custom articles load
      });
    return () => {
      cancelled = true;
    };
  }, [allCombinedArticles, handleOpenArticle]);

  const handleNavigate = useCallback(
    (page: AppPage, category?: string, query?: string) => {
      setActivePage(page);
      if (category !== undefined) setExploreCategory(category);
      if (query !== undefined) setExploreQuery(query);
      if (page === 'notifications') handleMarkAllRead();
      if (page === 'admin') setAdminInitialSection('overview');
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/news/')) {
        const targetPath =
          page === 'about' || page === 'privacy' || page === 'terms' || page === 'developer' || page === 'contact'
            ? `/${page}`
            : '/';
        if (window.location.pathname !== targetPath) {
          window.history.replaceState(null, '', targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleMarkAllRead],
  );

  const handleEnableBrowserAlerts = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setBrowserAlertsEnabled(true);
        showToast('تم تفعيل تنبيهات الجهاز بنجاح.');
      } else {
        showToast('التنبيهات داخل الموقع مفعّلة دائماً.');
      }
    } catch {
      showToast('التنبيهات داخل الموقع مفعّلة دائماً.');
    }
  }, [showToast]);

  const handleUpdateAlertPrefs = useCallback((patch: Partial<AlertPreferences>) => {
    setAlertPrefs((prev) => {
      const next: AlertPreferences = { ...prev, ...patch };
      saveAlertPrefs(next);
      return next;
    });
  }, []);

  const handleToggleFollowCategory = useCallback(
    (category: string) => {
      setAlertPrefs((prev) => {
        const exists = prev.followedCategories.includes(category);
        const followedCategories = exists
          ? prev.followedCategories.filter((c) => c !== category)
          : [...prev.followedCategories, category];
        const next: AlertPreferences = { ...prev, followedCategories };
        saveAlertPrefs(next);
        showToast(
          exists
            ? `تم إلغاء متابعة إشعارات قسم «${category}».`
            : `تم تفعيل إشعارات قسم «${category}» بنجاح.`,
        );
        return next;
      });
    },
    [showToast],
  );

  const handleClearAutoAlerts = useCallback(() => {
    clearAutoAlerts();
    setAutoAlerts([]);
    showToast('تم مسح التنبيهات التلقائية.');
  }, [showToast]);

  const handleDeleteCombinedNotification = useCallback(
    (item: NotificationItem & { isAuto?: boolean }) => {
      if (item.isAuto) {
        setAutoAlerts((prev) => {
          const next = prev.filter((x) => x.id !== item.id);
          saveAutoAlerts(next);
          return next;
        });
        return;
      }
      deleteNotification(item.id).catch(() => showToast('تعذر حذف الإشعار.'));
    },
    [showToast],
  );

  const handleTestAlert = useCallback(() => {
    const sample: AutoAlertItem = {
      id: `auto-test-${Date.now()}`,
      isAuto: true,
      reason: 'important',
      category: 'أخبار مصر',
      title: 'اختبار ناجح: نظام الإشعارات التلقائية يعمل الآن',
      body: 'ستصلك تنبيهات الأخبار العاجلة والأقسام التي تتابعها وتغيّرات الأسعار تلقائياً.',
      type: 'breaking',
      articleId: '',
      link: '',
      authorId: 'auto-system',
      createdAt: new Date().toISOString(),
    };
    pushAutoAlerts([sample]);
  }, [pushAutoAlerts]);

  const handleToggleBookmark = useCallback(
    async (article: NewsArticle) => {
      const exists = bookmarkedIdSet.has(article.id);
      if (!user) {
        if (exists) {
          setBookmarks((prev) => {
            const next = prev.filter((b) => b.articleId !== article.id);
            saveGuestBookmarks(next);
            return next;
          });
          showToast('تمت إزالة الخبر من المحفوظات.');
        } else {
          const item: BookmarkItem = {
            articleId: article.id,
            userId: 'guest',
            title: article.title,
            source: article.source,
            category: article.category,
            link: article.link,
            image: article.image,
            excerpt: article.excerpt,
            pubDate: article.pubDate,
          };
          setBookmarks((prev) => {
            const next = [item, ...prev.filter((b) => b.articleId !== article.id)];
            saveGuestBookmarks(next);
            return next;
          });
          showToast('تم حفظ الخبر على جهازك.');
        }
        return;
      }
      if (exists) {
        try {
          await removeUserBookmark(user.uid, article.id);
          void adjustBookmarkCounter(-1);
          setBookmarks((prev) => prev.filter((b) => b.articleId !== article.id));
          showToast('تمت إزالة الخبر من المحفوظات.');
        } catch {
          showToast('تعذر إزالة الخبر.');
        }
      } else {
        try {
          await addUserBookmark(user.uid, article);
          void adjustBookmarkCounter(1, { id: article.id, title: article.title });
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
          showToast('تعذر حفظ الخبر.');
        }
      }
    },
    [user, bookmarkedIdSet, showToast],
  );

  const handleRemoveBookmark = useCallback(
    async (articleId: string) => {
      if (!user) {
        setBookmarks((prev) => {
          const next = prev.filter((b) => b.articleId !== articleId);
          saveGuestBookmarks(next);
          return next;
        });
        return;
      }
      try {
        await removeUserBookmark(user.uid, articleId);
        void adjustBookmarkCounter(-1);
        setBookmarks((prev) => prev.filter((b) => b.articleId !== articleId));
      } catch {
        showToast('تعذر إزالة الخبر.');
      }
    },
    [user, showToast],
  );

  const handleOpenBookmark = useCallback(
    (item: BookmarkItem) => {
      const found = allCombinedArticles.find((a) => a.id === item.articleId);
      handleOpenArticle(
        found || {
          id: item.articleId,
          title: item.title,
          source: item.source,
          category: item.category,
          link: item.link,
          image: item.image,
          excerpt: item.excerpt,
          pubDate: item.pubDate,
          isCustom: false,
        },
      );
    },
    [allCombinedArticles, handleOpenArticle],
  );

  const handleOpenNotification = useCallback(
    (item: NotificationItem & { reason?: AutoAlertItem['reason'] }) => {
      handleMarkAllRead();
      if (item.articleId) {
        const found = allCombinedArticles.find((a) => a.id === item.articleId);
        if (found) {
          handleOpenArticle(found);
          return;
        }
      }
      if (item.reason === 'market') {
        handleNavigate('home');
        return;
      }
      handleNavigate('explore', 'all', item.title.split(' ').slice(0, 3).join(' '));
    },
    [allCombinedArticles, handleMarkAllRead, handleNavigate, handleOpenArticle],
  );

  const handleBreakingClick = useCallback(
    (headline: string) => {
      const match = visibleArticles.find((a) => a.title === headline);
      if (match) handleOpenArticle(match);
      else handleNavigate('explore', 'all', headline.split(' ').slice(0, 3).join(' '));
    },
    [visibleArticles, handleNavigate, handleOpenArticle],
  );

  return (
    <div className="min-h-screen bg-[#fbf9f5] dark:bg-[#111110] text-stone-900 dark:text-stone-100 flex flex-col transition-colors pb-16 lg:pb-0">
      <Navbar
        portalTitle={settings.portalTitle}
        activePage={activePage}
        bookmarkCount={bookmarks.length}
        unreadNotifCount={unreadNotifCount}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        onOpenSearch={() => setSearchOpen(true)}
        onNavigate={handleNavigate}
        onOpenQuickPublish={() => setQuickPublishOpen(true)}
      />

      {activePage !== 'admin' && (
        <BreakingBar headlines={breakingHeadlines} onHeadlineClick={handleBreakingClick} />
      )}

      {isOffline && (
        <div className="bg-amber-600 text-white text-xs font-bold px-4 py-2 text-center flex items-center justify-center gap-2 no-print">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>أنت غير متصل بالإنترنت حالياً — يمكنك تصفح الأخبار والمقالات المحفوظة على جهازك.</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {authError && (
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm font-bold text-accent">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activePage === 'home' && (
          <HomePage
            visibleArticles={visibleArticles}
            pinnedSet={pinnedSet}
            bookmarkedIdSet={bookmarkedIdSet}
            notifications={combinedNotifications}
            unreadNotifCount={unreadNotifCount}
            followedCategories={alertPrefs.followedCategories}
            isAdmin={isAdmin}
            refreshing={refreshing}
            lastSyncedAt={lastSyncedAt}
            readingHistory={readingHistory}
            onClearHistory={handleClearHistory}
            onRefresh={() => {
              loadLiveFeed(true);
              loadFirestorePublic();
            }}
            onOpenSearch={() => setSearchOpen(true)}
            onNavigate={handleNavigate}
            onOpenArticle={handleOpenArticle}
            onToggleBookmark={handleToggleBookmark}
            onToggleFollowCategory={handleToggleFollowCategory}
            onMarketPulseUpdate={handleMarketPulseUpdate}
            onOpenQuickPublish={() => setQuickPublishOpen(true)}
            onStartAudioBriefing={() => setAudioBriefingOpen(true)}
          />
        )}

        {activePage === 'explore' && (
          <ExplorePage
            articles={visibleArticles}
            bookmarkedIdSet={bookmarkedIdSet}
            followedCategories={alertPrefs.followedCategories}
            category={exploreCategory}
            query={exploreQuery}
            onCategoryChange={setExploreCategory}
            onQueryChange={setExploreQuery}
            onOpenArticle={handleOpenArticle}
            onToggleBookmark={handleToggleBookmark}
            onToggleFollowCategory={handleToggleFollowCategory}
          />
        )}

        {activePage === 'saved' && (
          <SavedPage
            bookmarks={bookmarks}
            onOpenBookmark={handleOpenBookmark}
            onRemoveBookmark={handleRemoveBookmark}
            onGoExplore={() => handleNavigate('explore', 'all', '')}
          />
        )}

        {activePage === 'notifications' && (
          <NotificationsPage
            notifications={combinedNotifications}
            lastReadAt={lastReadNotifAt}
            isAdmin={isAdmin}
            browserAlertsEnabled={browserAlertsEnabled}
            alertPrefs={alertPrefs}
            followedKeywords={readFollowedKeywords()}
            onEnableBrowserAlerts={handleEnableBrowserAlerts}
            onUpdateAlertPrefs={handleUpdateAlertPrefs}
            onToggleFollowCategory={handleToggleFollowCategory}
            onTestAlert={handleTestAlert}
            onMarkAllRead={handleMarkAllRead}
            onOpenNotification={handleOpenNotification}
            onDeleteNotification={handleDeleteCombinedNotification}
            onClearAutoAlerts={handleClearAutoAlerts}
            onOpenAdminNotifications={() => {
              setAdminInitialSection('notifications');
              setActivePage('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activePage === 'admin' && (
          <AdminWorkspace
            initialSection={adminInitialSection}
            feedArticles={allCombinedArticles}
            settings={settings}
            notifications={notifications}
            onDataChanged={loadFirestorePublic}
            onNotifyToast={showToast}
          />
        )}

        {activePage === 'about' && (
          <AboutPage settings={settings} onNavigate={handleNavigate} />
        )}

        {activePage === 'privacy' && (
          <PrivacyPage settings={settings} onNavigate={handleNavigate} />
        )}

        {activePage === 'terms' && (
          <TermsPage settings={settings} onNavigate={handleNavigate} />
        )}

        {activePage === 'developer' && (
          <DeveloperPage
            settings={settings}
            isAdmin={isAdmin}
            onNavigate={handleNavigate}
            onNotifyToast={showToast}
            onOpenAdminSettings={() => {
              setAdminInitialSection('settings');
              setActivePage('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activePage === 'contact' && (
          <ContactPage
            settings={settings}
            onNavigate={handleNavigate}
            onNotifyToast={showToast}
          />
        )}
      </main>

      <Footer
        portalTitle={settings.portalTitle}
        credit={settings.credit}
        contactPhone={settings.contactPhone}
        isAdmin={isAdmin}
        onNavigate={handleNavigate}
      />

      <ArticleReader
        article={selectedArticle}
        allArticles={visibleArticles}
        isBookmarked={selectedArticle ? bookmarkedIdSet.has(selectedArticle.id) : false}
        onToggleBookmark={handleToggleBookmark}
        onSelectRelated={handleOpenArticle}
        onClose={handleCloseArticle}
      />

      <SearchModal
        open={searchOpen}
        articles={visibleArticles}
        onClose={() => setSearchOpen(false)}
        onSelectArticle={handleOpenArticle}
        onSearchInArchive={(q) => handleNavigate('explore', 'all', q)}
      />

      <PublishNewsModal
        open={quickPublishOpen}
        settings={settings}
        onClose={() => setQuickPublishOpen(false)}
        onPublished={(msg) => {
          showToast(msg);
          loadFirestorePublic();
        }}
      />

      <AuthModal />

      <AudioBriefingBar
        open={audioBriefingOpen}
        articles={visibleArticles}
        onClose={() => setAudioBriefingOpen(false)}
        onOpenArticle={handleOpenArticle}
      />

      {!selectedArticle && (
        <MobileBottomNav
          activePage={activePage}
          unreadNotifCount={unreadNotifCount}
          bookmarkCount={bookmarks.length}
          onNavigate={handleNavigate}
          onOpenSearch={() => setSearchOpen(true)}
        />
      )}

      {showScrollTop && !selectedArticle && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-40 w-11 h-11 rounded-full bg-navy hover:bg-accent text-white shadow-xl border border-white/15 flex items-center justify-center cursor-pointer transition-colors no-print"
          aria-label="العودة للأعلى"
          title="العودة للأعلى"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {activeAlertBanner && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 w-[calc(100vw-2rem)] max-w-sm bg-navy text-white border border-gold/40 border-r-4 border-r-accent rounded-xl shadow-2xl p-4 space-y-2 no-print">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-extrabold text-gold">
              <BellRing className="w-3.5 h-3.5 animate-pulse" />
              <span>
                {activeAlertBanner.reason === 'market'
                  ? 'تنبيه أسعار وطقس تلقائي'
                  : activeAlertBanner.reason === 'category'
                  ? `متابعة قسم ${activeAlertBanner.category || ''}`
                  : activeAlertBanner.reason === 'keyword'
                  ? 'تنبيه كلمة تتابعها'
                  : 'إشعار عاجل ومهم'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlertBanner(null)}
              className="text-slate-300 hover:text-white cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs font-bold leading-snug line-clamp-2">{activeAlertBanner.title}</p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                const target = activeAlertBanner;
                setActiveAlertBanner(null);
                handleOpenNotification(target);
              }}
              className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-dark text-white text-[11px] font-extrabold cursor-pointer transition-colors"
            >
              {activeAlertBanner.articleId ? 'اقرأ الخبر' : 'عرض التفاصيل'}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-bold shadow-2xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
}
