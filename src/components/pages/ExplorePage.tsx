import { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, CalendarDays, FileText, Filter, LayoutGrid, List, Search, X } from 'lucide-react';
import { CATEGORY_META, getCategoryColor } from '../../lib/categoryMeta';
import { buildArticleSearchText, normalizeArabic } from '../../lib/newsUtils';
import { NEWS_CATEGORIES, NewsArticle } from '../../types';
import { NewsCard } from '../news/NewsCard';

interface ExplorePageProps {
  articles: NewsArticle[];
  bookmarkedIdSet: Set<string>;
  followedCategories: string[];
  category: string;
  query: string;
  onCategoryChange: (cat: string) => void;
  onQueryChange: (q: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleFollowCategory: (cat: string) => void;
}

export function ExplorePage({
  articles,
  bookmarkedIdSet,
  followedCategories,
  category,
  query,
  onCategoryChange,
  onQueryChange,
  onOpenArticle,
  onToggleBookmark,
  onToggleFollowCategory,
}: ExplorePageProps) {
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '2d' | '7d'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'fulltext'>('newest');
  const [onlyFullText, setOnlyFullText] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [visibleCount, setVisibleCount] = useState<number>(12);

  useEffect(() => {
    setVisibleCount(12);
  }, [category, query]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of articles) {
      map.set(a.category, (map.get(a.category) || 0) + 1);
    }
    return map;
  }, [articles]);

  const sources = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of articles) {
      counts.set(a.source, (counts.get(a.source) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [articles]);

  const filtered = useMemo(() => {
    const q = normalizeArabic(query);
    const now = Date.now();
    const maxAgeMs =
      dateFilter === 'today'
        ? 24 * 60 * 60 * 1000
        : dateFilter === '2d'
        ? 48 * 60 * 60 * 1000
        : dateFilter === '7d'
        ? 7 * 24 * 60 * 60 * 1000
        : Infinity;

    const list = articles.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (sourceFilter !== 'all' && a.source !== sourceFilter) return false;
      if (onlyFullText && !a.fullTextReady && !a.isCustom) return false;
      if (maxAgeMs < Infinity) {
        const ts = new Date(a.pubDate).getTime();
        if (Number.isNaN(ts) || now - ts > maxAgeMs) return false;
      }
      if (q && !buildArticleSearchText(a).includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      if (sortOrder === 'fulltext') {
        const aF = a.fullTextReady || a.isCustom ? 1 : 0;
        const bF = b.fullTextReady || b.isCustom ? 1 : 0;
        if (aF !== bF) return bF - aF;
        return new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
      }
      const diff = new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
    return list;
  }, [articles, category, sourceFilter, dateFilter, onlyFullText, query, sortOrder]);

  const shown = filtered.slice(0, visibleCount);
  const categoryInfo = category !== 'all' ? CATEGORY_META[category] : null;
  const hasFilters = category !== 'all' || sourceFilter !== 'all' || dateFilter !== 'all' || Boolean(query) || onlyFullText;

  const resetAllFilters = () => {
    onCategoryChange('all');
    setSourceFilter('all');
    setDateFilter('all');
    setOnlyFullText(false);
    onQueryChange('');
    setVisibleCount(12);
  };

  return (
    <div className="space-y-6">
      {/* Deep Navy Editorial Masthead Banner */}
      <div className="bg-navy text-white rounded-xl p-6 sm:p-7 border-t-[3px] border-accent shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {category !== 'all' && (
              <span
                className="w-2.5 h-7 rounded-sm inline-block"
                style={{ backgroundColor: getCategoryColor(category) }}
              />
            )}
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {category === 'all' ? 'الأقسام والأرشيف الكامل' : category}
            </h1>
            {category !== 'all' && (
              <button
                type="button"
                onClick={() => onToggleFollowCategory(category)}
                className={`h-8 px-3 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  followedCategories.includes(category)
                    ? 'bg-accent text-white border-accent'
                    : 'bg-white/10 text-white border-white/25 hover:bg-accent hover:border-accent'
                }`}
              >
                {followedCategories.includes(category) ? (
                  <>
                    <BellRing className="w-3.5 h-3.5" />
                    <span>تتابع هذا القسم</span>
                  </>
                ) : (
                  <>
                    <Bell className="w-3.5 h-3.5" />
                    <span>تابع إشعارات القسم</span>
                  </>
                )}
              </button>
            )}
          </div>
          <p className="text-sm text-slate-300 max-w-xl">
            {categoryInfo
              ? categoryInfo.desc
              : 'تصفح وابحث في جميع أخبار مصر والعالم ووزارة التربية والتعليم مع دعم قراءة النص الكامل والمتابعة التلقائية.'}
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setVisibleCount(12);
            }}
            placeholder="ابحث بالعنوان أو المصدر..."
            className="w-full h-11 rounded-lg bg-navy-light border border-white/15 focus:border-gold pr-10 pl-9 text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5 lg:sticky lg:top-20 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-navy dark:text-white inline-flex items-center gap-2">
              <Filter className="w-4 h-4 text-accent" />
              تصفية النتائج
            </h2>
            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-bold text-accent hover:underline cursor-pointer"
              >
                مسح الكل
              </button>
            )}
          </div>

          <label className="flex items-center justify-between gap-2 p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <FileText className="w-3.5 h-3.5" />
              مقالات بنص كامل فقط
            </span>
            <input
              type="checkbox"
              checked={onlyFullText}
              onChange={(e) => {
                setOnlyFullText(e.target.checked);
                setVisibleCount(12);
              }}
              className="accent-emerald-600 w-4 h-4"
            />
          </label>

          {/* Date Range Filter */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-accent" />
              الفترة الزمنية
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ['all', 'الكل'],
                ['today', 'اليوم'],
                ['2d', 'آخر يومين'],
                ['7d', 'هذا الأسبوع'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setDateFilter(key);
                    setVisibleCount(12);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    dateFilter === key
                      ? 'bg-accent text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-navy dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">الأقسام</p>
            <div className="flex flex-wrap lg:flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setVisibleCount(12);
                }}
                className={`flex items-center justify-between gap-2 text-right px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  category === 'all'
                    ? 'bg-navy dark:bg-accent text-white'
                    : 'text-navy dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>كل الأقسام</span>
                <span className="text-[10px] opacity-75 tabular-nums">{articles.length}</span>
              </button>
              {NEWS_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onCategoryChange(cat);
                    setVisibleCount(12);
                  }}
                  className={`flex items-center justify-between gap-2 text-right px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-navy dark:bg-accent text-white'
                      : 'text-navy dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="text-[10px] opacity-75 tabular-nums">{categoryCounts.get(cat) || 0}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400">المصدر</label>
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setVisibleCount(12);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-navy dark:text-white focus:outline-none focus:border-accent"
            >
              <option value="all">جميع المصادر ({articles.length})</option>
              {sources.map(([src, count]) => (
                <option key={src} value={src}>{src} ({count})</option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400">الترتيب</label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'fulltext')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-navy dark:text-white focus:outline-none focus:border-accent"
            >
              <option value="newest">الأحدث أولاً</option>
              <option value="oldest">الأقدم أولاً</option>
              <option value="fulltext">المقالات الكاملة أولاً</option>
            </select>
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5">
            <span className="text-xs font-bold text-navy dark:text-slate-300 tabular-nums">
              عرض {shown.length} من أصل {filtered.length} خبر
            </span>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-navy text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-navy'
                }`}
                title="عرض شبكي"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">شبكة</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                  viewMode === 'list'
                    ? 'bg-navy text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-navy'
                }`}
                title="عرض تحريري"
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">قائمة</span>
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
              <p className="font-display text-lg font-bold text-navy dark:text-white">
                لا توجد نتائج مطابقة للفلاتر المختارة
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-4 py-2 rounded-lg bg-accent text-white text-xs font-bold cursor-pointer"
              >
                إعادة تعيين الفلاتر
              </button>
            </div>
          ) : (
            <>
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5'
                    : 'space-y-4'
                }
              >
                {shown.map((art) => (
                  <NewsCard
                    key={art.id}
                    article={art}
                    variant={viewMode === 'list' ? 'list' : 'grid'}
                    saved={bookmarkedIdSet.has(art.id)}
                    showCategory={category === 'all'}
                    onOpen={onOpenArticle}
                    onToggleBookmark={onToggleBookmark}
                  />
                ))}
              </div>

              {filtered.length > visibleCount && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 12)}
                    className="px-7 py-2.5 rounded-lg bg-navy text-white text-sm font-bold hover:bg-accent cursor-pointer transition-colors"
                  >
                    عرض المزيد من الأخبار ({filtered.length - visibleCount} متبقية)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
