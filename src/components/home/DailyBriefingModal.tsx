import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Newspaper, X } from 'lucide-react';
import { getCategoryColor } from '../../lib/categoryMeta';
import { formatArabicToday, formatRelativeArabic } from '../../lib/newsUtils';
import { buildArticleShareUrl } from '../../lib/shareUtils';
import { NEWS_CATEGORIES, NewsArticle } from '../../types';

interface DailyBriefingModalProps {
  open: boolean;
  articles: NewsArticle[];
  onClose: () => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export function DailyBriefingModal({
  open,
  articles,
  onClose,
  onSelectArticle,
}: DailyBriefingModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const briefingGroups = useMemo(() => {
    return NEWS_CATEGORIES.map((cat) => ({
      cat,
      color: getCategoryColor(cat),
      items: articles.filter((a) => a.category === cat).slice(0, 2),
    })).filter((g) => g.items.length > 0);
  }, [articles]);

  const topSix = useMemo(() => articles.slice(0, 6), [articles]);

  if (!open) return null;

  const handleCopyDigest = async () => {
    const lines = [
      `📰 موجز أخبار التعليم اليوم — ${formatArabicToday()}`,
      '',
      ...topSix.map(
        (a, i) => `${i + 1}) ${a.title}\n   (${a.source} · ${buildArticleShareUrl(a.id)})`,
      ),
      '',
      'تابع التفاصيل الكاملة على بوابة أخبار التعليم',
    ];
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      } catch {
        setCopied(false);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#0b1628] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-navy text-white px-5 sm:px-6 py-4 border-b-[3px] border-accent flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center shrink-0">
              <Newspaper className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                نشرة اليوم — أبرز أخبار التعليم
              </h2>
              <p className="text-[11px] text-slate-300">{formatArabicToday()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyDigest()}
              className="h-9 px-3 rounded-lg bg-white/15 hover:bg-accent text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'تم نسخ النشرة' : 'نسخ للجروبات'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {briefingGroups.map((group) => (
            <section key={group.cat} className="space-y-2.5">
              <h3 className="font-display text-sm font-extrabold text-navy dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                <span className="w-1.5 h-4 rounded-sm" style={{ backgroundColor: group.color }} />
                {group.cat}
              </h3>
              <ul className="space-y-2">
                {group.items.map((art) => (
                  <li key={art.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectArticle(art);
                      }}
                      className="w-full text-right p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-accent transition-colors cursor-pointer group space-y-1"
                    >
                      <p className="text-xs sm:text-sm font-bold text-navy dark:text-white group-hover:text-accent leading-snug">
                        {art.title}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {art.source} · <span className="tabular-nums">{formatRelativeArabic(art.pubDate)}</span>
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
