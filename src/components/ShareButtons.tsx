import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Share2, X } from 'lucide-react';
import { buildArticleShareUrl } from '../lib/shareUtils';
import { recordArticleShare } from '../services/analyticsService';
import { NewsImage } from './NewsImage';
import { ShareCardGenerator } from './ShareCardGenerator';

interface ShareButtonsProps {
  title: string;
  url?: string;
  articleId: string;
  category?: string;
  image?: string;
  source?: string;
  compact?: boolean;
}

export function ShareButtons({
  title,
  articleId,
  category,
  image,
  source,
  compact = false,
}: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [previewOpen]);

  const shareUrl = buildArticleShareUrl(articleId);
  const encodedText = encodeURIComponent(`${title}\n${shareUrl}`);
  const encodedUrl = encodeURIComponent(shareUrl);

  const copyLinkOnly = async (channel = 'نسخ الرابط') => {
    void recordArticleShare({ id: articleId, title, category }, channel);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback textarea copy
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {
        setCopied(false);
      }
    }
  };

  const handleUniversalShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: `${title} — أخبار التعليم`,
          url: shareUrl,
        });
        void recordArticleShare({ id: articleId, title, category }, 'مشاركة عامة');
        return;
      } catch (err) {
        // User cancelled or browser blocked Web Share API — fall through to preview card/copy
        if (err && typeof err === 'object' && 'name' in err && String((err as { name: unknown }).name) === 'AbortError') {
          return;
        }
      }
    }
    if (compact) {
      await copyLinkOnly('نسخ رابط سريع');
    } else {
      setPreviewOpen((prev) => !prev);
      await copyLinkOnly('مشاركة برابط بصورة');
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleUniversalShare();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md bg-navy/10 text-navy hover:bg-navy hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-accent cursor-pointer transition-colors"
          title="مشاركة رابط عام بالصورة"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Share2 className="w-3 h-3" />}
          <span>{copied ? 'تم النسخ' : 'مشاركة'}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void copyLinkOnly('نسخ رابط');
          }}
          className="p-1 text-slate-500 hover:text-navy dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
          title="نسخ الرابط العام"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void handleUniversalShare()}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-lg bg-navy text-white hover:bg-accent transition-colors cursor-pointer shadow-sm"
      >
        <Share2 className="w-3.5 h-3.5 text-gold" />
        <span>مشاركة عامة برابط</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setPreviewOpen(true);
          void copyLinkOnly('نسخ الرابط بالصورة');
        }}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-navy dark:hover:border-gold transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
        <span>{copied ? 'تم نسخ الرابط!' : 'نسخ الرابط'}</span>
      </button>

      {previewOpen && (
        <div
          className="fixed inset-0 z-[70] bg-navy/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#0d1c33] rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-navy text-white flex items-center justify-between">
              <span className="text-sm font-extrabold flex items-center gap-2">
                <Share2 className="w-4 h-4 text-gold" />
                رابط المشاركة العام بالصورة
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Rich link preview card exactly as social apps render it */}
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                <div className="aspect-[16/9] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <NewsImage
                    src={image || ''}
                    alt={title}
                    category={category || 'أخبار الوزارة'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 space-y-1">
                  <p className="text-[11px] font-bold text-accent">
                    أخبار التعليم{source ? ` · ${source}` : ''}
                  </p>
                  <p className="text-sm font-extrabold text-navy dark:text-white leading-snug line-clamp-2">
                    {title}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate" dir="ltr">
                    {shareUrl}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  dir="ltr"
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => void copyLinkOnly('نسخ رابط عام')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-dark text-white text-xs font-bold cursor-pointer shrink-0 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                الصق الرابط في أي مكان (رسائل، جروبات، أو أي تطبيق) وسيظهر تلقائياً بعنوان الخبر وصورته ويفتح مباشرة داخل الموقع.
              </p>

              <ShareCardGenerator
                title={title}
                category={category || 'أخبار مصر'}
                source={source || 'بوابة الأخبار'}
                image={image}
              />

              <div className="grid grid-cols-3 gap-2 pt-1">
                <a
                  href={`https://wa.me/?text=${encodedText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordArticleShare({ id: articleId, title, category }, 'واتساب')}
                  className="py-2 text-center text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                >
                  واتساب
                </a>
                <a
                  href={`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordArticleShare({ id: articleId, title, category }, 'تيليجرام')}
                  className="py-2 text-center text-xs font-bold rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
                >
                  تيليجرام
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordArticleShare({ id: articleId, title, category }, 'فيسبوك')}
                  className="py-2 text-center text-xs font-bold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors"
                >
                  فيسبوك
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
