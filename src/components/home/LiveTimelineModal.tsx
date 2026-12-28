import { useEffect, useMemo, useState } from 'react';
import { Clock, FileText, Radio, X } from 'lucide-react';
import { getCategoryColor } from '../../lib/categoryMeta';
import { formatRelativeArabic } from '../../lib/newsUtils';
import { NewsArticle } from '../../types';

interface LiveTimelineModalProps {
  open: boolean;
  articles: NewsArticle[];
  onClose: () => void;
  onSelectArticle: (article: NewsArticle) => void;
}

const SCOPE_FILTERS: Array<{ id: string; label: string; cats?: string[] }> = [
  { id: 'all', label: 'الكل' },
  { id: 'egypt', label: 'مصر', cats: ['أخبار مصر', 'حوادث وقضاء', 'منوعات وطقس'] },
  { id: 'world', label: 'عالمي', cats: ['عالمي ودولي'] },
  { id: 'economy', label: 'اقتصاد', cats: ['اقتصاد وأعمال'] },
  { id: 'sports', label: 'رياضة', cats: ['رياضة'] },
  { id: 'tech', label: 'تكنولوجيا وصحة', cats: ['تكنولوجيا', 'صحة وعلوم', 'فن وثقافة'] },
  {
    id: 'edu',
    label: 'التعليم',
    cats: [
      'أخبار الوزارة',
      'امتحانات',
      'البكالوريا والثانوية',
      'المعلمون والوظائف',
      'مدارس ومصروفات',
      'قرارات وبيانات',
      'أنشطة وفعاليات',
    ],
  },
];

function groupBucketLabel(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = diffMs / 60000;
  if (mins <= 60) return 'آخر ساعة';
  if (mins <= 6 * 60) return 'خلال آخر 6 ساعات';
  if (mins <= 24 * 60) return 'اليوم';
  if (mins <= 48 * 60) return 'أمس';
  return 'أخبار سابقة';
}

export function LiveTimelineModal({
  open,
  articles,
  onClose,
  onSelectArticle,
}: LiveTimelineModalProps) {
  const [scope, setScope] = useState('all');

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const groups = useMemo(() => {
    const def = SCOPE_FILTERS.find((s) => s.id === scope);
    const filtered = articles
      .filter((a) => !def?.cats || def.cats.includes(a.category))
      .sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime())
      .slice(0, 60);

    const bucketOrder = ['آخر ساعة', 'خلال آخر 6 ساعات', 'اليوم', 'أمس', 'أخبار سابقة'];
    const map = new Map<string, NewsArticle[]>();
    for (const art of filtered) {
      const lbl = groupBucketLabel(art.pubDate);
      const list = map.get(lbl) || [];
      list.push(art);
      map.set(lbl, list);
    }
    return bucketOrder.filter((lbl) => map.has(lbl)).map((lbl) => ({ lbl, items: map.get(lbl)! }));
  }, [articles, scope]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] bg-navy/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] bg-white dark:bg-[#0b1628] rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-navy text-white px-5 py-4 border-b-2 border-accent flex items-center justify-between shrink-0">
          <h2 className="font-display text-base sm:text-lg font-extrabold flex items-center gap-2">
            <Radio className="w-4 h-4 text-accent animate-pulse" />
            <span>آخر الأخبار دقيقة بدقيقة</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scope Filter Pills */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 bg-slate-50 dark:bg-slate-900">
          {SCOPE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setScope(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                scope === f.id
                  ? 'bg-accent text-white'
                  : 'bg-white dark:bg-slate-800 text-navy dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-accent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {groups.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">لا توجد أخبار مطابقة في هذا القسم حالياً.</p>
          ) : (
            groups.map((g) => (
              <div key={g.lbl} className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-accent">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{g.lbl}</span>
                  <span className="text-slate-400 tabular-nums">({g.items.length})</span>
                </div>
                <ol className="relative border-r-2 border-slate-200 dark:border-slate-800 pr-5 space-y-3">
                  {g.items.map((art) => (
                    <li key={art.id} className="relative">
                      <span
                        className="w-2.5 h-2.5 rounded-full absolute -right-[26px] top-2 ring-4 ring-white dark:ring-[#0b1628]"
                        style={{ backgroundColor: getCategoryColor(art.category) }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectArticle(art);
                        }}
                        className="w-full text-right p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-accent cursor-pointer transition-colors group space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span
                            className="font-extrabold"
                            style={{ color: getCategoryColor(art.category) }}
                          >
                            {art.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{art.source}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeArabic(art.pubDate)}</span>
                          {art.fullTextReady && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold">
                              · <FileText className="w-3 h-3" /> كامل
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-navy dark:text-white group-hover:text-accent leading-snug">
                          {art.title}
                        </p>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
