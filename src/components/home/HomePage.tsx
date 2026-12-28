import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  ChevronLeft,
  FileText,
  Headphones,
  History,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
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
import { PrayerTimesWidget } from './PrayerTimesWidget';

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
  onStartAudioBriefing?: () => void;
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
  onOpenSearch: _onOpenSearch,
  onNavigate,
  onOpenArticle,
  onToggleBookmark,
  onToggleFollowCategory,
  onMarketPulseUpdate,
  onOpenQuickPublish,
  onStartAudioBriefing,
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
    <div className="space-y-8">
      {/* Calm Broadsheet Dateline + Utility Actions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200 dark:border-stone-800">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-stone-600 dark:text-stone-400">
            <span className="font-bold text-stone-900 dark:text-stone-100">
              {formatArabicToday()}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">القاهرة {cairoTime}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline tabular-nums">{visibleArticles.length} خبر محدث</span>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <span className="hidden md:inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
              <FileText className="w-3.5 h-3.5" />
              {fullTextCount} بنص كامل
            </span>
            {lastSyncedAt && (
              <>
                <span aria-hidden="true" className="hidden lg:inline">·</span>
                <span className="hidden lg:inline text-xs text-stone-500 tabular-nums">
                  آخر تحديث {new Date(lastSyncedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTimelineOpen(true)}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>دقيقة بدقيقة</span>
            </button>

            <button
              type="button"
              onClick={() => setBriefingOpen(true)}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold hover:border-stone-900 dark:hover:border-stone-300 transition-colors cursor-pointer"
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>نشرة اليوم</span>
            </button>

            {onStartAudioBriefing && (
              <button
                type="button"
                onClick={onStartAudioBriefing}
                className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold hover:border-accent hover:text-accent transition-colors cursor-pointer"
                title="استمع لأهم 8 أخبار الآن"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">استمع للنشرة</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFavPicker((s) => !s)}
              className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                favCats.length > 0 || showFavPicker
                  ? 'border-accent text-accent'
                  : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-900'
              }`}
              title="اختيار أقسامك المفضلة"
            >
              <Star className={`w-3.5 h-3.5 ${favCats.length > 0 ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">
                {favCats.length > 0 ? `أقسامي (${favCats.length})` : 'خصّص أخبارك'}
              </span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-accent hover:text-accent transition-colors cursor-pointer disabled:opacity-60"
              title="تحديث الأخبار"
              aria-label="تحديث الأخبار"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenQuickPublish}
                className="h-8 px-3 inline-flex items-center gap-1 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-bold hover:bg-accent dark:hover:bg-accent dark:hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>نشر</span>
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

        {/* Clean Typographic Category Jump Strip */}
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar pb-1 text-xs sm:text-[13px]">
          {NEWS_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onNavigate('explore', cat)}
              className="font-semibold text-stone-600 dark:text-stone-400 hover:text-accent whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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

        <aside className="lg:col-span-4 lg:border-r lg:border-stone-200 dark:lg:border-stone-800 lg:pr-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b-2 border-stone-900 dark:border-stone-100">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-50">
              أحدث النشرات
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('explore', 'all')}
              className="text-xs font-bold text-accent hover:underline cursor-pointer"
            >
              عرض الكل
            </button>
          </div>
          <ol className="divide-y divide-stone-200 dark:divide-stone-800 flex-1 flex flex-col justify-between">
            {latestRail.map((story, idx) => (
              <li key={story.id} className="py-3.5 last:pb-0">
                <button
                  type="button"
                  onClick={() => onOpenArticle(story)}
                  className="flex items-start gap-3 text-right w-full group cursor-pointer"
                >
                  <span className="font-display text-lg font-extrabold text-stone-300 dark:text-stone-600 group-hover:text-accent transition-colors tabular-nums leading-none pt-1">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[14px] font-bold text-stone-900 dark:text-stone-100 group-hover:text-accent transition-colors leading-snug line-clamp-2">
                      {story.title}
                    </p>
                    <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                      {story.category} · <span className="tabular-nums">{formatRelativeArabic(story.pubDate)}</span>
                      {story.fullTextReady && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold"> · مقال كامل</span>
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
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-stone-200 dark:divide-stone-800 border-b border-stone-200 dark:border-stone-800 pb-6">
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
              <div key={sec.name} className="space-y-5">
                <div className="flex items-center justify-between gap-4 border-b border-stone-900 dark:border-stone-200 pb-2">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
                      {sec.name}
                    </h2>
                    <span className="text-xs font-medium text-stone-400 tabular-nums">
                      {sec.items.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFollowCategory(sec.name)}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                        followedSet.has(sec.name)
                          ? 'bg-accent text-white border-accent'
                          : 'text-stone-600 dark:text-stone-400 border-stone-300 dark:border-stone-700 hover:border-accent hover:text-accent'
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
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-stone-700 dark:text-stone-300 hover:text-accent cursor-pointer transition-colors"
                    >
                      <span>المزيد</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {useMagazineSplit ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* Lead Feature */}
                    <article className="md:col-span-6 flex flex-col justify-between gap-3">
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(lead)}
                          className="aspect-[16/10] w-full rounded-md overflow-hidden bg-stone-100 dark:bg-stone-800 block cursor-pointer group relative"
                        >
                          <NewsImage
                            src={lead.image}
                            alt={lead.title}
                            category={lead.category}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                          <span>{lead.source}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeArabic(lead.pubDate)}</span>
                          {lead.fullTextReady && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                                <FileText className="w-3 h-3" />
                                مقال كامل
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-extrabold text-stone-900 dark:text-stone-50 leading-snug">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(lead)}
                            className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-3"
                          >
                            {lead.title}
                          </button>
                        </h3>
                        {lead.excerpt && (
                          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed line-clamp-3">
                            {lead.excerpt}
                          </p>
                        )}
                      </div>
                    </article>

                    {/* Compact Stacked Siblings */}
                    <div className="md:col-span-6 md:border-r md:border-stone-200 dark:md:border-stone-800 md:pr-6 divide-y divide-stone-200/80 dark:divide-stone-800 flex flex-col justify-between">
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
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

        {/* Clean Unboxed Sticky Sidebar (4 cols) */}
        <aside className="lg:col-span-4 lg:border-r lg:border-stone-200 dark:lg:border-stone-800 lg:pr-6 space-y-6 lg:sticky lg:top-20">
          {/* Owner Control Shortcut */}
          {isAdmin && (
            <div className="rounded-lg bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <ShieldCheck className="w-4 h-4 text-accent" />
                <span>لوحة المالك والرسائل</span>
              </div>
              <p className="text-xs opacity-80 leading-relaxed">
                انشر خبراً جديداً، راجع رسائل «تواصل معنا»، وعدّل رقم هاتفك من الإعدادات.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenQuickPublish}
                  className="flex-1 h-9 rounded-md bg-accent text-white text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  + نشر خبر
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="flex-1 h-9 rounded-md border border-white/25 dark:border-stone-300 text-xs font-bold hover:opacity-80 transition-opacity cursor-pointer"
                >
                  لوحة التحكم
                </button>
              </div>
            </div>
          )}

          {/* Latest Alerts Widget */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-stone-200 dark:border-stone-800">
              <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-accent" />
                آخر التنبيهات
                {unreadNotifCount > 0 && (
                  <span className="text-[11px] font-bold text-accent tabular-nums">({unreadNotifCount})</span>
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
              <p className="text-xs text-stone-500 dark:text-stone-400 py-1">
                لا توجد تنبيهات عاجلة حالياً.
              </p>
            ) : (
              <ul className="divide-y divide-stone-200/70 dark:divide-stone-800">
                {notifications.slice(0, 4).map((n) => (
                  <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('notifications')}
                      className="text-right w-full group cursor-pointer"
                    >
                      <p className="text-xs font-bold text-stone-900 dark:text-stone-100 group-hover:text-accent leading-snug line-clamp-2">
                        {n.title}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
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

          {/* Live Egyptian Prayer Times */}
          <PrayerTimesWidget />

          {/* Real Multi-Source Trending Clusters */}
          <TrendingClustersWidget
            articles={visibleArticles}
            onSearchTopic={(topic) => onNavigate('explore', 'all', topic)}
          />

          {/* Trending Topics */}
          <div className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50">
              موضوعات يبحث عنها الجميع
            </h3>
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onNavigate('explore', 'all', topic)}
                  className="px-2.5 py-1 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1a1918] text-xs font-semibold text-stone-700 dark:text-stone-300 hover:border-accent hover:text-accent transition-colors cursor-pointer"
                >
                  #{topic}
                </button>
              ))}
            </div>
          </div>

          {/* Top Sources */}
          <div className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50">
              أبرز المصادر النشطة
            </h3>
            <ul className="space-y-2 text-xs">
              {topSources.map(([src, count]) => (
                <li key={src} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('explore', 'all', src)}
                    className="font-semibold text-stone-800 dark:text-stone-200 hover:text-accent cursor-pointer truncate"
                  >
                    {src}
                  </button>
                  <span className="font-medium text-stone-500 dark:text-stone-400 tabular-nums shrink-0">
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
