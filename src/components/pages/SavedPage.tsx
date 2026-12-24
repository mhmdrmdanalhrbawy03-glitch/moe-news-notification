import { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatRelativeArabic } from '../../lib/newsUtils';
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
  const { user, signInWithGoogle } = useAuth();
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return bookmarks;
    return bookmarks.filter(
      (b) =>
        b.title.toLowerCase().includes(term) ||
        b.source.toLowerCase().includes(term) ||
        b.category.toLowerCase().includes(term),
    );
  }, [bookmarks, q]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-accent flex items-center justify-center mx-auto">
          <Bookmark className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          احفظ أخبارك المهمة في حسابك
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          سجّل الدخول بحساب Google لمزامنة الأخبار التي تحفظها والرجوع إليها في أي وقت ومن أي جهاز.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-2.5 rounded-xl bg-accent text-white text-sm font-bold hover:bg-accent-dark transition-colors cursor-pointer"
        >
          تسجيل الدخول بحساب Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            الأخبار المحفوظة
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            لديك {bookmarks.length} خبر محفوظ ومتزامن مع حسابك
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث داخل المحفوظات..."
            className="w-full h-10 rounded-xl bg-slate-100 dark:bg-slate-800 pr-10 pl-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {bookmarks.length === 0 ? 'لم تحفظ أي أخبار بعد' : 'لا توجد محفوظات مطابقة للبحث'}
          </p>
          <button
            type="button"
            onClick={onGoExplore}
            className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-accent text-white text-xs font-bold hover:opacity-90 cursor-pointer"
          >
            تصفح أحدث الأخبار
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <article
              key={item.articleId}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between"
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
                  <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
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
                {item.link ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-slate-600 dark:text-slate-300 hover:text-accent"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>المصدر</span>
                  </a>
                ) : (
                  <span />
                )}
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
