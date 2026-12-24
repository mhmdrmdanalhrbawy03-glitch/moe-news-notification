import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  ChevronLeft,
  FileText,
  History,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { AppPage, getCategoryColor, QUICK_TOPICS } from '../../lib/categoryMeta';
import {
  formatArabicToday,
  formatRelativeArabic,
  formatTimestampArabic,
} from '../../lib/newsUtils';
import { HistoryEntry } from '../../lib/readingHistory';
import { NEWS_CATEGORIES, NewsArticle, NotificationItem } from '../../types';
import { HeroCarousel } from '../HeroCarousel';
import { NewsCard } from '../news/NewsCard';
import { NewsImage } from '../NewsImage';
import { AcademicMilestonesBar } from './AcademicMilestonesBar';
import { DailyBriefingModal } from './DailyBriefingModal';
import { LiveMarketStrip } from './LiveMarketStrip';
import { LiveTimelineModal } from './LiveTimelineModal';
import { MarketPulseSnapshot } from './MarketShareModal';
import { KeywordWatchlistWidget, TrendingClustersWidget } from './NewsroomSidebarWidgets';
import { NewsStoriesStrip } from './NewsStoriesStrip';

const FAV_CATS_KEY = 'moe-news-fav-categories';

function readFavCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAV_CATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

interface HomePageProps {
  visibleArticles: NewsArticle[];
  pinnedSet: Set<string>;
  bookmarkedIdSet: Set<string>;
  notifications: NotificationItem[];
  unreadNotifCount: number;
  followedCategories: string[];
  isAdmin: boolean;
  refreshing: boolean;
  lastSyncedAt?: number | null;
  readingHistory?: HistoryEntry[];
  onClearHistory?: () => void;
  onRefresh: () => void;
  onOpenSearch: () => void;
  onNavigate: (page: AppPage, category?: string, query?: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleFollowCategory: (category: string) => void;
  onMarketPulseUpdate?: (snapshot: MarketPulseSnapshot) => void;
  onOpenQuickPublish: () => void;
}

export function HomePage({
  visibleArticles,
  pinnedSet,
  bookmarkedIdSet,
  notifications,
  unreadNotifCount,
  followedCategories,
  isAdmin,
  refreshing,
  lastSyncedAt,
  readingHistory = [],
  onClearHistory,
  onRefresh,
  onOpenSearch,
  onNavigate,
  onOpenArticle,
  onToggleBookmark,
  onToggleFollowCategory,
  onMarketPulseUpdate,
  onOpenQuickPublish,
}: HomePageProps) {
  const [cairoTime, setCairoTime] = useState<string>(() =>
    new Date().toLocaleTimeString('ar-EG', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
    }),
  );
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [favCats, setFavCats] = useState<string[]>(() => readFavCategories());
  const [showFavPicker, setShowFavPicker] = useState(false);

  const toggleFavCat = (cat: string) => {
    setFavCats((prev) => {
      const next = prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat];
      try {
        localStorage.setItem(FAV_CATS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  useEffect(() => {
    const t = setInterval(() => {
      setCairoTime(
        new Date().toLocaleTimeString('ar-EG', {
          timeZone: 'Africa/Cairo',
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const heroSlides = useMemo(() => {
    const sorted = [...visibleArticles].sort((a, b) => {
      const aP = Boolean(a.isPinned) || pinnedSet.has(a.id);
      const bP = Boolean(b.isPinned) || pinnedSet.has(b.id);
      if (aP !== bP) return aP ? -1 : 1;
      return new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
    });
    const picked: NewsArticle[] = [];
    const usedCats = new Set<string>();
    for (const art of sorted) {
      const isPinned = Boolean(art.isPinned) || pinnedSet.has(art.id);
      if (isPinned || !usedCats.has(art.category)) {
        picked.push(art);
        usedCats.add(art.category);
      }
      if (picked.length >= 5) break;
    }
    if (picked.length < 5) {
      const usedIds = new Set(picked.map((p) => p.id));
      for (const art of sorted) {
        if (!usedIds.has(art.id)) picked.push(art);
        if (picked.length >= 5) break;
      }
    }
    return picked;
  }, [visibleArticles, pinnedSet]);

  const latestRail = useMemo(() => visibleArticles.slice(5, 10), [visibleArticles]);
  const spotlightThree = useMemo(() => visibleArticles.slice(10, 13), [visibleArticles]);

  const fullTextCount = useMemo(
    () => visibleArticles.filter((a) => a.fullTextReady || a.isCustom).length,
    [visibleArticles],
  );

  const personalizedArticles = useMemo(() => {
    if (favCats.length === 0) return [];
    const set = new Set(favCats);
    return visibleArticles.filter((a) => set.has(a.category)).slice(0, 4);
  }, [visibleArticles, favCats]);

  const followedSet = useMemo(() => new Set(followedCategories), [followedCategories]);

  const sections = useMemo(() => {
    return NEWS_CATEGORIES.map((cat) => ({
      name: cat,
      color: getCategoryColor(cat),
      items: visibleArticles.filter((a) => a.category === cat),
    })).filter((s) => s.items.length > 0);
  }, [visibleArticles]);

  const topSources = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of visibleArticles) {
      counts.set(a.source, (counts.get(a.source) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);
  }, [visibleArticles]);

  return (
    <div className="space-y-7">
      {/* Compact Broadcast Status + Quick Category Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-navy dark:text-white">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              {formatArabicToday()}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-semibold">القاهرة {cairoTime}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline tabular-nums">{visibleArticles.length} خبر محدث</span>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <span className="hidden md:inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
              <FileText className="w-3.5 h-3.5" />
              {fullTextCount} مقال بنص كامل
            </span>
            {lastSyncedAt && (
              <>
                <span aria-hidden="true" className="hidden lg:inline">·</span>
                <span className="hidden lg:inline text-xs text-slate-500 tabular-nums">
                  آخر تحديث {new Date(lastSyncedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTimelineOpen(true)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>دقيقة بدقيقة</span>
            </button>

            <button
              type="button"
              onClick={() => setBriefingOpen(true)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-navy text-white text-xs font-bold hover:bg-accent transition-colors cursor-pointer"
            >
              <Newspaper className="w-3.5 h-3.5 text-gold" />
              <span>نشرة اليوم</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFavPicker((s) => !s)}
              className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                favCats.length > 0 || showFavPicker
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-gold text-navy dark:text-gold'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-navy dark:text-slate-200 hover:border-gold'
              }`}
              title="اختيار أقسامك المفضلة"
            >
              <Star className={`w-3.5 h-3.5 ${favCats.length > 0 ? 'fill-gold text-gold' : ''}`} />
              <span className="hidden sm:inline">
                {favCats.length > 0 ? `أقسامي (${favCats.length})` : 'خصّص أخبارك'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenSearch}
              className="h-9 px-3.5 inline-flex items-center gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-navy dark:text-slate-200 hover:border-navy dark:hover:border-gold hover:text-accent transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بحث فوري</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-navy dark:text-slate-200 hover:border-accent hover:text-accent transition-colors cursor-pointer disabled:opacity-60"
              title="تحديث الأخبار"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenQuickPublish}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>نشر خبر</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Personalization Picker */}
        {showFavPicker && (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-gold/40 p-4 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-navy dark:text-white inline-flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 fill-gold text-gold" />
                اختر الأقسام التي تهمك لتظهر لك في «مختارات لك» دائماً:
              </p>
              {favCats.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFavCats([]);
                    try {
                      localStorage.removeItem(FAV_CATS_KEY);
                    } catch {
                      // Ignore
                    }
                  }}
                  className="text-[11px] font-bold text-accent hover:underline cursor-pointer"
                >
                  مسح الاختيارات
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {NEWS_CATEGORIES.map((cat) => {
                const selected = favCats.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleFavCat(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-accent text-white border-accent'
                        : 'bg-slate-50 dark:bg-slate-800 text-navy dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-gold'
                    }`}
                  >
                    {selected ? `✓ ${cat}` : `+ ${cat}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* One-click Category Jump Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {NEWS_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onNavigate('explore', cat)}
              className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-navy dark:text-slate-200 hover:bg-navy hover:text-white hover:border-navy dark:hover:bg-accent dark:hover:border-accent whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Live Egypt Weather, Currencies & Gold Bar */}
      <LiveMarketStrip onPulseUpdate={onMarketPulseUpdate} />

      {/* News Stories Bubble Strip + Immersive Viewer */}
      <NewsStoriesStrip
        articles={visibleArticles}
        bookmarkedIdSet={bookmarkedIdSet}
        onOpenArticle={onOpenArticle}
        onToggleBookmark={onToggleBookmark}
      />

      {/* Flagship Front-Page Hero: Carousel + Latest Rail */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <HeroCarousel
            slides={heroSlides}
            pinnedSet={pinnedSet}
            onSelectArticle={onOpenArticle}
          />
        </div>

        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col shadow-sm">
          <div className="flex items-center justify-between px-5 py-3.5 bg-navy text-white border-b-2 border-accent">
            <h2 className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent inline-block animate-pulse" />
              أحدث النشرات
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('explore', 'all')}
              className="text-xs font-bold text-gold hover:text-white cursor-pointer transition-colors"
            >
              عرض الكل
            </button>
          </div>
          <ol className="px-5 py-2 divide-y divide-slate-100 dark:divide-slate-800 flex-1 flex flex-col justify-between">
            {latestRail.map((story, idx) => (
              <li key={story.id} className="py-3 first:pt-1.5 last:pb-1">
                <button
                  type="button"
                  onClick={() => onOpenArticle(story)}
                  className="flex items-start gap-3 text-right w-full group cursor-pointer"
                >
                  <span className="font-display text-xl font-extrabold text-gold/80 group-hover:text-accent transition-colors tabular-nums leading-none pt-1">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-bold text-navy dark:text-slate-100 group-hover:text-accent transition-colors leading-snug line-clamp-2">
                      {story.title}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {story.category} · <span className="tabular-nums">{formatRelativeArabic(story.pubDate)}</span>
                      {story.fullTextReady && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold"> · مقال كامل</span>
                      )}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      {/* Academic Calendar Milestones Countdown */}
      <AcademicMilestonesBar />

      {/* Personalized «مختارات لك» Shelf */}
      {personalizedArticles.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-navy dark:text-white inline-flex items-center gap-2">
              <Star className="w-4 h-4 fill-gold text-gold" />
              <span>مختارات لك</span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                ({favCats.join(' · ')})
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setShowFavPicker(true)}
              className="text-[11px] font-bold text-accent hover:underline cursor-pointer"
            >
              تعديل أقسامي
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {personalizedArticles.map((art) => (
              <NewsCard
                key={`fav-${art.id}`}
                article={art}
                saved={bookmarkedIdSet.has(art.id)}
                variant="grid"
                showCategory
                onOpen={onOpenArticle}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
        </section>
      )}

      {/* Continue Reading Recent History Strip */}
      {readingHistory.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-navy dark:text-white inline-flex items-center gap-2">
              <History className="w-4 h-4 text-accent" />
              <span>أكمل القراءة</span>
              <span className="text-xs font-bold text-slate-400 tabular-nums">({readingHistory.length})</span>
            </h2>
            {onClearHistory && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-accent cursor-pointer transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>مسح السجل</span>
              </button>
            )}
          </div>
          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
            {readingHistory.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  const found = visibleArticles.find((a) => a.id === item.id);
                  onOpenArticle(
                    found || {
                      id: item.id,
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
                }}
                className="w-[260px] sm:w-[290px] shrink-0 flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent transition-colors text-right cursor-pointer group shadow-sm"
              >
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                  <NewsImage
                    src={item.image}
                    alt={item.title}
                    category={item.category}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-navy dark:text-white group-hover:text-accent line-clamp-2 leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {item.source} · {item.category}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3-Card Horizontal Spotlight Strip */}
      {spotlightThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {spotlightThree.map((art) => (
            <NewsCard
              key={art.id}
              article={art}
              saved={bookmarkedIdSet.has(art.id)}
              variant="horizontal"
              onOpen={onOpenArticle}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
        </section>
      )}

      {/* Main 2-Column Editorial Split + Sticky Sidebar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Editorial Feed (8 cols) */}
        <div className="lg:col-span-8 space-y-10">
          {sections.map((sec, secIdx) => {
            const useMagazineSplit = secIdx % 2 === 0 && sec.items.length >= 2;
            const lead = sec.items[0];
            const restCompact = sec.items.slice(1, 5);
            const gridItems = sec.items.slice(0, 3);

            return (
              <div key={sec.name} className="space-y-4">
                <div className="flex items-center justify-between gap-4 border-b-2 border-navy dark:border-slate-700 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2 h-5 rounded-sm inline-block"
                      style={{ backgroundColor: sec.color }}
                    />
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-navy dark:text-white">
                      {sec.name}
                    </h2>
                    <span className="text-xs font-bold text-slate-400 tabular-nums">
                      ({sec.items.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFollowCategory(sec.name)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                        followedSet.has(sec.name)
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white dark:bg-slate-900 text-navy dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-accent hover:text-accent'
                      }`}
                      title={followedSet.has(sec.name) ? 'إلغاء متابعة إشعارات القسم' : 'متابعة إشعارات هذا القسم'}
                    >
                      {followedSet.has(sec.name) ? (
                        <>
                          <BellRing className="w-3 h-3" />
                          <span>متابَع</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3 h-3" />
                          <span>متابعة</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('explore', sec.name)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-navy dark:text-slate-300 hover:text-accent cursor-pointer transition-colors"
                    >
                      <span>المزيد</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {useMagazineSplit ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
                    {/* Lead Feature */}
                    <article className="md:col-span-6 flex flex-col justify-between gap-3">
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(lead)}
                          className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 block cursor-pointer group relative"
                        >
                          <NewsImage
                            src={lead.image}
                            alt={lead.title}
                            category={lead.category}
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                          />
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>{lead.source}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeArabic(lead.pubDate)}</span>
                          {lead.fullTextReady && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold">
                                <FileText className="w-3 h-3" />
                                مقال كامل
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-extrabold text-navy dark:text-white leading-snug">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(lead)}
                            className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-3"
                          >
                            {lead.title}
                          </button>
                        </h3>
                        {lead.excerpt && (
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                            {lead.excerpt}
                          </p>
                        )}
                      </div>
                    </article>

                    {/* Compact Stacked Siblings */}
                    <div className="md:col-span-6 md:border-r md:border-slate-100 md:dark:border-slate-800 md:pr-5 divide-y divide-slate-100 dark:divide-slate-800 flex flex-col justify-between">
                      {restCompact.map((item) => (
                        <NewsCard
                          key={item.id}
                          article={item}
                          saved={bookmarkedIdSet.has(item.id)}
                          variant="compact"
                          onOpen={onOpenArticle}
                          onToggleBookmark={onToggleBookmark}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {gridItems.map((item) => (
                      <NewsCard
                        key={item.id}
                        article={item}
                        saved={bookmarkedIdSet.has(item.id)}
                        variant="grid"
                        onOpen={onOpenArticle}
                        onToggleBookmark={onToggleBookmark}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Sticky Utility Sidebar (4 cols) */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-20">
          {/* Owner Control Shortcut */}
          {isAdmin && (
            <div className="rounded-xl bg-navy text-white p-5 space-y-3 border-t-[3px] border-accent shadow-sm">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <ShieldCheck className="w-5 h-5 text-gold" />
                <span>مركز المالك والتحليلات</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                انشر خبراً جديداً مع إشعار فوري للزوار أو تابع الإحصائيات وإدارة التعليقات من لوحة المالك.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenQuickPublish}
                  className="flex-1 h-9 rounded-lg bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer"
                >
                  + نشر خبر
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="flex-1 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  لوحة المالك
                </button>
              </div>
            </div>
          )}

          {/* Latest Alerts Widget */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-display text-sm font-extrabold text-navy dark:text-white inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-accent" />
                آخر التنبيهات
                {unreadNotifCount > 0 && (
                  <span className="text-[11px] font-extrabold text-accent tabular-nums">({unreadNotifCount})</span>
                )}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-bold text-accent hover:underline cursor-pointer"
              >
                الكل
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                لا توجد تنبيهات عاجلة حالياً. ستظهر لك فور نشرها من الإدارة.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.slice(0, 4).map((n) => (
                  <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('notifications')}
                      className="text-right w-full group cursor-pointer"
                    >
                      <p className="text-xs font-bold text-navy dark:text-white group-hover:text-accent leading-snug line-clamp-2">
                        {n.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {n.type === 'breaking' ? 'عاجل' : n.type === 'article' ? 'خبر جديد' : 'تنويه'} ·{' '}
                        <span className="tabular-nums">{formatTimestampArabic(n.createdAt)}</span>
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Custom Keyword Watchlist Radar */}
          <KeywordWatchlistWidget
            articles={visibleArticles}
            onSearchKeyword={(kw) => onNavigate('explore', 'all', kw)}
          />

          {/* Real Multi-Source Trending Clusters */}
          <TrendingClustersWidget
            articles={visibleArticles}
            onSearchTopic={(topic) => onNavigate('explore', 'all', topic)}
          />

          {/* Trending Topics */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 shadow-sm">
            <h3 className="font-display text-sm font-extrabold text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              موضوعات يبحث عنها الجميع
            </h3>
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onNavigate('explore', 'all', topic)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-navy dark:text-slate-200 hover:bg-navy hover:text-white dark:hover:bg-accent transition-colors cursor-pointer"
                >
                  #{topic}
                </button>
              ))}
            </div>
          </div>

          {/* Top Egyptian Sources */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 shadow-sm">
            <h3 className="font-display text-sm font-extrabold text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              المصادر المصرية والعالمية النشطة
            </h3>
            <ul className="space-y-2.5 text-xs">
              {topSources.map(([src, count]) => (
                <li key={src} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('explore', 'all', src)}
                    className="font-semibold text-navy dark:text-slate-200 hover:text-accent cursor-pointer truncate"
                  >
                    {src}
                  </button>
                  <span className="font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {count} خبر
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      <DailyBriefingModal
        open={briefingOpen}
        articles={visibleArticles}
        onClose={() => setBriefingOpen(false)}
        onSelectArticle={onOpenArticle}
      />

      <LiveTimelineModal
        open={timelineOpen}
        articles={visibleArticles}
        onClose={() => setTimelineOpen(false)}
        onSelectArticle={onOpenArticle}
      />
    </div>
  );
}
