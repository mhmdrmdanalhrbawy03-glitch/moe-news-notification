import { useMemo, useState } from 'react';
import { Bookmark, BookOpen, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatRelativeArabic, normalizeArabic } from '../../lib/newsUtils';
import { BookmarkItem } from '../../types';
import { NewsImage } from '../NewsImage';

interface SavedPageProps {
  bookmarks: BookmarkItem[];
  onOpenBookmark: (item: BookmarkItem) => void;
  onRemoveBookmark: (articleId: string) => void;
  onGoExplore: () => void;
}

export function SavedPage({
  bookmarks,
  onOpenBookmark,
  onRemoveBookmark,
  onGoExplore,
}: SavedPageProps) {
  const { user, openAuthModal } = useAuth();
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const term = normalizeArabic(q);
    if (!term) return bookmarks;
    return bookmarks.filter((b) =>
      normalizeArabic(`${b.title} ${b.source} ${b.category}`).includes(term),
    );
  }, [bookmarks, q]);

  return (
    <div className="space-y-6">
      <div className="border-b border-stone-300 dark:border-stone-800 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50">
            الأخبار المحفوظة
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 tabular-nums mt-1">
            {user
              ? `لديك ${bookmarks.length} خبر محفوظ ومتزامن مع حسابك`
              : `لديك ${bookmarks.length} خبر محفوظ على هذا الجهاز`}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث داخل المحفوظات..."
            className="w-full h-10 rounded-md bg-white dark:bg-[#1a1918] border border-stone-300 dark:border-stone-700 focus:border-accent pr-10 pl-4 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none"
          />
        </div>
      </div>

      {!user && (
        <div className="bg-stone-100 dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="font-semibold text-stone-800 dark:text-stone-200 inline-flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-accent shrink-0" />
            <span>محفوظاتك متاحة على هذا الجهاز الآن — سجّل الدخول لمزامنتها على كل أجهزتك.</span>
          </p>
          <button
            type="button"
            onClick={openAuthModal}
            className="px-3.5 py-1.5 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 font-bold hover:bg-accent dark:hover:bg-accent dark:hover:text-white cursor-pointer shrink-0 transition-colors"
          >
            تسجيل الدخول للمزامنة
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
          <p className="font-display text-lg font-bold text-navy dark:text-white">
            {bookmarks.length === 0 ? 'لم تحفظ أي أخبار بعد' : 'لا توجد محفوظات مطابقة للبحث'}
          </p>
          <button
            type="button"
            onClick={onGoExplore}
            className="px-5 py-2.5 rounded-lg bg-navy dark:bg-accent text-white text-xs font-bold hover:opacity-90 cursor-pointer"
          >
            تصفح أحدث الأخبار
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <article
              key={item.articleId}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-navy/40 dark:hover:border-slate-600 transition-all shadow-sm"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onOpenBookmark(item)}
                  className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden block cursor-pointer"
                >
                  <NewsImage
                    src={item.image}
                    alt={item.title}
                    category={item.category}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>
                <div className="p-4 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="text-accent font-bold">{item.category}</span> · {item.source} ·{' '}
                    <span className="tabular-nums">{formatRelativeArabic(item.pubDate)}</span>
                  </div>
                  <h2 className="font-display text-[15px] font-bold text-navy dark:text-white leading-snug">
                    <button
                      type="button"
                      onClick={() => onOpenBookmark(item)}
                      className="text-right hover:text-accent cursor-pointer line-clamp-3"
                    >
                      {item.title}
                    </button>
                  </h2>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => onOpenBookmark(item)}
                  className="inline-flex items-center gap-1 font-bold text-navy dark:text-slate-300 hover:text-accent cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>قراءة المقال</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(item.articleId)}
                  className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-accent cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>إزالة</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
