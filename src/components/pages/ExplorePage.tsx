import { useMemo, useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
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
      if (q && !buildArticleSearchText(a).includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      const diff = new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
    return list;
  }, [articles, category, sourceFilter, query, sortOrder]);

  const shown = filtered.slice(0, visibleCount);
  const categoryInfo = category !== 'all' ? CATEGORY_META[category] : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            {category !== 'all' && (
              <span
                className="w-2 h-7 rounded-full inline-block"
                style={{ backgroundColor: getCategoryColor(category) }}
              />
            )}
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {category === 'all' ? 'الأقسام والأرشيف الكامل' : category}
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {categoryInfo
              ? categoryInfo.desc
              : 'تصفح وابحث في جميع أخبار وزارة التربية والتعليم المصرية حسب القسم أو المصدر.'}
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
            className="w-full h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-accent focus:bg-white dark:focus:bg-slate-900 pr-10 pl-9 text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Filter className="w-4 h-4 text-accent" />
              تصفية النتائج
            </h2>
            {(category !== 'all' || sourceFilter !== 'all' || query) && (
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setSourceFilter('all');
                  onQueryChange('');
                  setVisibleCount(12);
                }}
                className="text-xs font-bold text-accent hover:underline cursor-pointer"
              >
                مسح
              </button>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">الأقسام</p>
            <div className="flex flex-wrap lg:flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setVisibleCount(12);
                }}
                className={`text-right px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  category === 'all'
                    ? 'bg-accent text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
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
                  className={`text-right px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-accent text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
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
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-accent"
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
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-accent"
            >
              <option value="newest">الأحدث أولاً</option>
              <option value="oldest">الأقدم أولاً</option>
            </select>
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">عرض {shown.length} من أصل {filtered.length} خبر</span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                لا توجد نتائج مطابقة للفلاتر المختارة
              </p>
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('all');
                  setSourceFilter('all');
                  onQueryChange('');
                }}
                className="px-4 py-2 rounded-xl bg-accent text-white text-xs font-bold cursor-pointer"
              >
                إعادة تعيين الفلاتر
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {shown.map((art) => (
                  <NewsCard
                    key={art.id}
                    article={art}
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
                    className="px-6 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white hover:border-accent hover:text-accent cursor-pointer transition-colors"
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
