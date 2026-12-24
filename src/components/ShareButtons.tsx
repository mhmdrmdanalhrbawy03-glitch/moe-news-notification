import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { recordArticleShare } from '../services/analyticsService';

interface ShareButtonsProps {
  title: string;
  url: string;
  articleId?: string;
  category?: string;
  compact?: boolean;
}

export function ShareButtons({
  title,
  url,
  articleId,
  category,
  compact = false,
}: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);
  const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : '');
  const encodedText = encodeURIComponent(`${title}\n${shareUrl}`);
  const encodedUrl = encodeURIComponent(shareUrl);

  const trackShare = () => {
    void recordArticleShare({ id: articleId, title, category });
  };

  const handleCopy = async () => {
    trackShare();
    try {
      await navigator.clipboard.writeText(`${title}\n${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <a
          href={`https://wa.me/?text=${encodedText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2 py-1 text-[11px] font-bold rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 transition-colors"
          title="مشاركة عبر واتساب"
          onClick={(e) => {
            e.stopPropagation();
            trackShare();
          }}
        >
          واتساب
        </a>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleCopy();
          }}
          className="p-1 text-slate-500 hover:text-navy dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
          title="نسخ الرابط"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 ml-1">
        <Share2 className="w-3.5 h-3.5" />
        مشاركة:
      </span>
      <a
        href={`https://wa.me/?text=${encodedText}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={trackShare}
        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
      >
        واتساب
      </a>
      <a
        href={`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(title)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={trackShare}
        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
      >
        تيليجرام
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={trackShare}
        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors"
      >
        فيسبوك
      </a>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? 'تم النسخ' : 'نسخ الخبر'}</span>
      </button>
    </div>
  );
}
