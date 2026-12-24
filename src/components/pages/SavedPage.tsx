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
      <div className="max-w-lg mx-auto my-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-[3px] border-t-accent rounded-xl p-8 text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 rounded-xl bg-navy text-gold flex items-center justify-center mx-auto">
          <Bookmark className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-navy dark:text-white">
          احفظ أخبارك المهمة في حسابك
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          سجّل الدخول بحساب Google لمزامنة الأخبار التي تحفظها والرجوع إليها في أي وقت ومن أي جهاز.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-2.5 rounded-lg bg-accent text-white text-sm font-bold hover:bg-accent-dark transition-colors cursor-pointer"
        >
          تسجيل الدخول بحساب Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-navy text-white rounded-xl p-6 sm:p-7 border-t-[3px] border-accent shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            الأخبار المحفوظة
          </h1>
          <p className="text-sm text-slate-300 tabular-nums mt-1">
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
            className="w-full h-10 rounded-lg bg-navy-light border border-white/15 focus:border-gold pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      </div>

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
                {item.link ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-navy dark:text-slate-300 hover:text-accent"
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
