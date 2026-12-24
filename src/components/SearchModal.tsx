import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileText, Search, X } from 'lucide-react';
import { getCategoryColor, QUICK_TOPICS } from '../lib/categoryMeta';
import { buildArticleSearchText, formatRelativeArabic, normalizeArabic } from '../lib/newsUtils';
import { NewsArticle } from '../types';
import { NewsImage } from './NewsImage';

interface SearchModalProps {
  open: boolean;
  articles: NewsArticle[];
  onClose: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  onSearchInArchive: (query: string) => void;
}

export function SearchModal({
  open,
  articles,
  onClose,
  onSelectArticle,
  onSearchInArchive,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const matches = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return articles.slice(0, 6);
    return articles.filter((a) => buildArticleSearchText(a).includes(q)).slice(0, 10);
  }, [articles, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-navy/75 backdrop-blur-sm p-4 pt-12 sm:pt-20"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 sm:px-5 h-14 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-accent shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                e.preventDefault();
                onSearchInArchive(query.trim());
                onClose();
              }
            }}
            placeholder="ابحث في كل أخبار وقرارات وزارة التربية والتعليم..."
            className="flex-1 bg-transparent text-sm sm:text-base font-semibold text-navy dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-navy dark:hover:text-white cursor-pointer"
            aria-label="إغلاق البحث"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Topics */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-500 ml-1">بحث سريع:</span>
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setQuery(topic)}
              className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-navy dark:text-slate-200 hover:border-accent hover:text-accent cursor-pointer transition-colors"
            >
              {topic}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {matches.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                لا توجد أخبار مطابقة لعبارة «{query}»
              </p>
              <p className="text-xs text-slate-500">جرّب كلمات أقصر مثل: الثانوية، البكالوريا، المعلمين، امتحانات</p>
            </div>
          ) : (
            matches.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => {
                  onSelectArticle(art);
                  onClose();
                }}
                className="w-full p-3.5 sm:px-5 flex items-center gap-3.5 text-right hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
              >
                <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                  <NewsImage src={art.image} alt={art.title} category={art.category} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="font-bold" style={{ color: getCategoryColor(art.category) }}>
                      {art.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{art.source}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">{formatRelativeArabic(art.pubDate)}</span>
                    {art.fullTextReady && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                          <FileText className="w-3 h-3" />
                          كامل
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-bold text-navy dark:text-white group-hover:text-accent transition-colors line-clamp-1">
                    {art.title}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        {query.trim() && (
          <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-semibold">ESC للإغلاق</span>
            <button
              type="button"
              onClick={() => {
                onSearchInArchive(query.trim());
                onClose();
              }}
              className="inline-flex items-center gap-1 font-extrabold text-accent hover:underline cursor-pointer"
            >
              <span>عرض كل النتائج في الأرشيف</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
