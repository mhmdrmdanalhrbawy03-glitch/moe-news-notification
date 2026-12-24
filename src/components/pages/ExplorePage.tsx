import { useMemo, useState } from 'react';
import { FileText, Filter, LayoutGrid, List, Search, X } from 'lucide-react';
import { CATEGORY_META, getCategoryColor } from '../../lib/categoryMeta';
import { buildArticleSearchText } from '../../lib/newsUtils';
import { NEWS_CATEGORIES, NewsArticle } from '../../types';
import { NewsCard } from '../news/NewsCard';

interface ExplorePageProps {
  articles: NewsArticle[];
  bookmarkedIdSet: Set<string>;
  category: string;
  query: string;
  onCategoryChange: (cat: string) => void;
  onQueryChange: (q: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
}

export function ExplorePage({
  articles,
  bookmarkedIdSet,
  category,
  query,
  onCategoryChange,
  onQueryChange,
  onOpenArticle,
  onToggleBookmark,
}: ExplorePageProps) {
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [onlyFullText, setOnlyFullText] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [visibleCount, setVisibleCount] = useState<number>(12);

  const sources = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of articles) {
      counts.set(a.source, (counts.get(a.source) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [articles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = articles.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (sourceFilter !== 'all' && a.source !== sourceFilter) return false;
      if (onlyFullText && !a.fullTextReady && !a.isCustom) return false;
      if (q && !buildArticleSearchText(a).includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      const diff = new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
    return list;
  }, [articles, category, sourceFilter, onlyFullText, query, sortOrder]);

  const shown = filtered.slice(0, visibleCount);
  const categoryInfo = category !== 'all' ? CATEGORY_META[category] : null;

  return (
    <div className="space-y-6">
      {/* Deep Navy Editorial Masthead Banner */}
      <div className="bg-navy text-white rounded-xl p-6 sm:p-7 border-t-[3px] border-accent shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            {category !== 'all' && (
              <span
                className="w-2.5 h-7 rounded-sm inline-block"
                style={{ backgroundColor: getCategoryColor(category) }}
              />
            )}
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {category === 'all' ? 'الأقسام والأرشيف الكامل' : category}
            </h1>
          </div>
          <p className="text-sm text-slate-300 max-w-xl">
            {categoryInfo
              ? categoryInfo.desc
              : 'تصفح وابحث في جميع أخبار وقرارات وزارة التربية والتعليم المصرية مع دعم قراءة النص الكامل للمقالات.'}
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
            {(category !== 'all' || sourceFilter !== 'all' || query || onlyFullText) && (
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setSourceFilter('all');
                  setOnlyFullText(false);
                  onQueryChange('');
                  setVisibleCount(12);
                }}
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

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">الأقسام</p>
            <div className="flex flex-wrap lg:flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setVisibleCount(12);
                }}
                className={`text-right px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  category === 'all'
                    ? 'bg-navy dark:bg-accent text-white'
                    : 'text-navy dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                كل الأقسام
              </button>
              {NEWS_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onCategoryChange(cat);
                    setVisibleCount(12);
                  }}
                  className={`text-right px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-navy dark:bg-accent text-white'
                      : 'text-navy dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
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
              <option value="all">جميع المصادر</option>
              {sources.map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400">الترتيب</label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-navy dark:text-white focus:outline-none focus:border-accent"
            >
              <option value="newest">الأحدث أولاً</option>
              <option value="oldest">الأقدم أولاً</option>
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
                onClick={() => {
                  onCategoryChange('all');
                  setSourceFilter('all');
                  setOnlyFullText(false);
                  onQueryChange('');
                }}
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
