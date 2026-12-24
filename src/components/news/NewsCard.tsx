import { Bookmark, FileText } from 'lucide-react';
import { getCategoryColor } from '../../lib/categoryMeta';
import { formatRelativeArabic } from '../../lib/newsUtils';
import { NewsArticle } from '../../types';
import { NewsImage } from '../NewsImage';
import { ShareButtons } from '../ShareButtons';

interface NewsCardProps {
  article: NewsArticle;
  saved: boolean;
  variant?: 'grid' | 'horizontal' | 'compact' | 'list';
  showCategory?: boolean;
  onOpen: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
}

export function NewsCard({
  article,
  saved,
  variant = 'grid',
  showCategory = false,
  onOpen,
  onToggleBookmark,
}: NewsCardProps) {
  const catColor = getCategoryColor(article.category);

  if (variant === 'compact') {
    return (
      <article className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 group">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {showCategory && (
              <>
                <span className="font-bold shrink-0" style={{ color: catColor }}>
                  {article.category}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="truncate">{article.source}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{formatRelativeArabic(article.pubDate)}</span>
          </div>
          <h3 className="text-sm font-bold text-navy dark:text-white leading-snug">
            <button
              type="button"
              onClick={() => onOpen(article)}
              className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-2"
            >
              {article.title}
            </button>
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onOpen(article)}
          className="w-20 h-14 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 cursor-pointer"
        >
          <NewsImage
            src={article.image}
            alt={article.title}
            category={article.category}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </button>
      </article>
    );
  }

  if (variant === 'list') {
    return (
      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 group hover:border-navy/40 dark:hover:border-slate-600 hover:shadow-md transition-all">
        <button
          type="button"
          onClick={() => onOpen(article)}
          className="sm:col-span-4 aspect-[16/10] sm:aspect-auto sm:min-h-[160px] bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer relative"
        >
          <NewsImage
            src={article.image}
            alt={article.title}
            category={article.category}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {article.isBreaking && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-accent text-white text-[10px] font-extrabold shadow">
              عاجل
            </span>
          )}
        </button>
        <div className="sm:col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="font-bold" style={{ color: catColor }}>
                {article.category}
              </span>
              <span aria-hidden="true">·</span>
              <span>{article.source}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatRelativeArabic(article.pubDate)}</span>
              {article.fullTextReady && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold">
                    <FileText className="w-3 h-3" />
                    مقال كامل
                  </span>
                </>
              )}
            </div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-navy dark:text-white leading-snug">
              <button
                type="button"
                onClick={() => onOpen(article)}
                className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-2"
              >
                {article.title}
              </button>
            </h3>
            {article.excerpt && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                {article.excerpt}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <ShareButtons
              title={article.title}
              articleId={article.id}
              category={article.category}
              image={article.image}
              source={article.source}
              compact
            />
            <button
              type="button"
              onClick={() => onToggleBookmark(article)}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                saved ? 'text-accent bg-red-50 dark:bg-red-950/50' : 'text-slate-400 hover:text-navy dark:hover:text-white'
              }`}
              title={saved ? 'إزالة من المحفوظات' : 'حفظ الخبر'}
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </article>
    );
  }

  if (variant === 'horizontal') {
    return (
      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-12 items-stretch group hover:border-navy/40 dark:hover:border-slate-600 hover:shadow-sm transition-all">
        <button
          type="button"
          onClick={() => onOpen(article)}
          className="col-span-4 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer relative min-h-[100px]"
        >
          <NewsImage
            src={article.image}
            alt={article.title}
            category={article.category}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </button>
        <div className="col-span-8 p-3.5 sm:p-4 flex flex-col justify-between gap-2">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="font-bold" style={{ color: catColor }}>
                {article.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums shrink-0">{formatRelativeArabic(article.pubDate)}</span>
            </div>
            <h3 className="font-display text-sm font-bold text-navy dark:text-white leading-snug">
              <button
                type="button"
                onClick={() => onOpen(article)}
                className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-2"
              >
                {article.title}
              </button>
            </h3>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{article.source}</span>
            <button
              type="button"
              onClick={() => onToggleBookmark(article)}
              className={`p-1 rounded cursor-pointer ${saved ? 'text-accent' : 'hover:text-navy dark:hover:text-white'}`}
              title={saved ? 'إزالة من المحفوظات' : 'حفظ الخبر'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between group hover:shadow-md hover:border-navy/35 dark:hover:border-slate-600 transition-all">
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
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-accent text-white text-[10px] font-extrabold shadow">
              عاجل
            </span>
          )}
        </button>

        <div className="p-4 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {showCategory && (
              <>
                <span className="font-bold shrink-0" style={{ color: catColor }}>
                  {article.category}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="truncate max-w-[115px]">{article.source}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{formatRelativeArabic(article.pubDate)}</span>
            {article.fullTextReady && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                  <FileText className="w-3 h-3" />
                  كامل
                </span>
              </>
            )}
          </div>

          <h3 className="font-display text-[15px] font-bold text-navy dark:text-white leading-snug">
            <button
              type="button"
              onClick={() => onOpen(article)}
              className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-3"
            >
              {article.title}
            </button>
          </h3>

          {article.excerpt && (
            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {article.excerpt}
            </p>
          )}
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <ShareButtons
          title={article.title}
          articleId={article.id}
          category={article.category}
          image={article.image}
          source={article.source}
          compact
        />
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
