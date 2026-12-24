import { Bookmark, ExternalLink, Trash2, X } from 'lucide-react';
import { formatRelativeArabic } from '../lib/newsUtils';
import { BookmarkItem } from '../types';
import { NewsImage } from './NewsImage';

interface BookmarksDrawerProps {
  open: boolean;
  bookmarks: BookmarkItem[];
  onClose: () => void;
  onRemove: (articleId: string) => void;
  onOpenBookmark: (item: BookmarkItem) => void;
}

export function BookmarksDrawer({
  open,
  bookmarks,
  onClose,
  onRemove,
  onOpenBookmark,
}: BookmarksDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white flex items-center justify-center">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                الأخبار المحفوظة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {bookmarks.length} خبر محفوظ في حسابك
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {bookmarks.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">قائمة الحفظ فارغة</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                اضغط على أيقونة الحفظ في أي خبر للاحتفاظ به في حسابك والرجوع إليه من أي جهاز.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookmarks.map((item) => (
                <li key={item.articleId} className="py-4 flex gap-3 items-start">
                  <button
                    type="button"
                    onClick={() => onOpenBookmark(item)}
                    className="w-20 h-16 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    <NewsImage
                      src={item.image}
                      alt={item.title}
                      category={item.category}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenBookmark(item)}
                      className="text-right text-sm font-bold text-slate-900 dark:text-white hover:text-accent leading-snug line-clamp-2 cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      <span>{item.source}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatRelativeArabic(item.pubDate)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        title="فتح المصدر"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemove(item.articleId)}
                      className="p-1.5 text-slate-400 hover:text-accent cursor-pointer"
                      title="إزالة من المحفوظات"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
