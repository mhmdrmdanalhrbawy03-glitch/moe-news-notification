import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Send,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { formatArabicToday } from '../../lib/newsUtils';

export interface MarketPulseSnapshot {
  updatedAt: string;
  city: { id: string; nameAr: string };
  weather: {
    tempC: number;
    feelsLikeC: number;
    highC: number;
    lowC: number;
    humidity: number;
    windKmh: number;
    code: number;
    labelAr: string;
  } | null;
  rates: Array<{ code: string; labelAr: string; egp: number }>;
  gold: {
    xauUsd: number;
    egp24: number;
    egp21: number;
    egp18: number;
    updatedAt: string;
  } | null;
}

export type MarketShareScope = 'all' | 'weather' | 'rates' | 'gold';

interface MarketShareModalProps {
  open: boolean;
  data: MarketPulseSnapshot | null;
  initialScope: MarketShareScope;
  onClose: () => void;
}

export function buildMarketShareText(
  data: MarketPulseSnapshot,
  scope: MarketShareScope,
  shareUrl: string,
): string {
  const cairoNow = new Date().toLocaleTimeString('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  });
  const lines: string[] = [];

  if (scope === 'weather') {
    lines.push(`حالة الطقس اليوم في ${data.city.nameAr} (${formatArabicToday()})`);
  } else if (scope === 'rates') {
    lines.push(`أسعار العملات مقابل الجنيه المصري اليوم (${formatArabicToday()})`);
  } else if (scope === 'gold') {
    lines.push(`أسعار الذهب اليوم في مصر (${formatArabicToday()})`);
  } else {
    lines.push(`نشرة الطقس والعملات والذهب اليوم في مصر (${formatArabicToday()})`);
  }
  lines.push(`آخر تحديث: الساعة ${cairoNow} بتوقيت القاهرة`);

  if ((scope === 'all' || scope === 'weather') && data.weather) {
    lines.push('');
    lines.push(`الطقس في ${data.city.nameAr}: ${data.weather.tempC}°C (${data.weather.labelAr})`);
    lines.push(`العظمى ${data.weather.highC}° · الصغرى ${data.weather.lowC}° · الرطوبة ${data.weather.humidity}% · الرياح ${data.weather.windKmh} كم/س`);
  }

  if ((scope === 'all' || scope === 'rates') && data.rates.length > 0) {
    lines.push('');
    lines.push('أسعار العملات:');
    for (const r of data.rates) {
      lines.push(`• ${r.labelAr} (${r.code}): ${r.egp.toFixed(2)} ج.م`);
    }
  }

  if ((scope === 'all' || scope === 'gold') && data.gold) {
    lines.push('');
    lines.push('الذهب العالمي (تقريبي بالجنيه المصري):');
    lines.push(`• عيار 24: ${data.gold.egp24.toLocaleString('en-US')} ج.م/جم`);
    lines.push(`• عيار 21: ${data.gold.egp21.toLocaleString('en-US')} ج.م/جم`);
    lines.push(`• عيار 18: ${data.gold.egp18.toLocaleString('en-US')} ج.م/جم`);
    lines.push(`• الأوقية عالمياً: $${data.gold.xauUsd.toLocaleString('en-US')}`);
  }

  lines.push('');
  lines.push(`تابع التحديثات اللحظية: ${shareUrl}`);
  return lines.join('\n');
}

function renderMarketCardBlob(
  data: MarketPulseSnapshot,
  scope: MarketShareScope,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const width = 1080;
    const height = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    // Editorial Deep Navy gradient canvas
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#071426');
    bg.addColorStop(0.55, '#0d1f3a');
    bg.addColorStop(1, '#06101f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle decorative geometric glow
    const glow = ctx.createRadialGradient(200, 220, 40, 200, 220, 420);
    glow.addColorStop(0, 'rgba(201, 151, 28, 0.16)');
    glow.addColorStop(1, 'rgba(201, 151, 28, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Top crimson bar
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(0, 0, width, 18);

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';

    // Header badge
    ctx.fillStyle = 'rgba(201, 151, 28, 0.18)';
    ctx.beginPath();
    ctx.roundRect(width - 330, 56, 266, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#f5d061';
    ctx.font = '800 24px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('بوابة الأخبار · بث مباشر', width - 86, 90);

    // Main title
    const title =
      scope === 'weather'
        ? `حالة الطقس في ${data.city.nameAr}`
        : scope === 'rates'
        ? 'أسعار العملات اليوم في مصر'
        : scope === 'gold'
        ? 'أسعار الذهب اليوم في مصر'
        : 'الطقس والعملات والذهب';

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 58px "Alexandria", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(title, width - 64, 192);

    const timeLabel = new Date().toLocaleTimeString('ar-EG', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`${formatArabicToday()} · تحديث ${timeLabel} بتوقيت القاهرة`, width - 64, 242);

    // Gold divider
    ctx.fillStyle = '#c9971c';
    ctx.fillRect(width - 260, 272, 196, 6);

    let y = 322;

    const drawCard = (cardY: number, cardH: number, accent: string) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(64, cardY, width - 128, cardH, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(width - 78, cardY + 28, 8, cardH - 56, 4);
      ctx.fill();
    };

    // Weather block
    if ((scope === 'all' || scope === 'weather') && data.weather) {
      const cardH = scope === 'weather' ? 380 : 210;
      drawCard(y, cardH, '#38bdf8');
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '800 28px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(`طقس ${data.city.nameAr} الآن`, width - 110, y + 58);

      ctx.fillStyle = '#ffffff';
      ctx.font = scope === 'weather' ? '800 118px "Alexandria", sans-serif' : '800 76px "Alexandria", sans-serif';
      ctx.fillText(`${data.weather.tempC}°C`, width - 110, y + (scope === 'weather' ? 190 : 148));

      ctx.fillStyle = '#e2e8f0';
      ctx.font = scope === 'weather' ? '700 36px "IBM Plex Sans Arabic", sans-serif' : '700 30px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(data.weather.labelAr, width - 380, y + (scope === 'weather' ? 168 : 138));

      ctx.fillStyle = '#cbd5e1';
      ctx.font = scope === 'weather' ? '600 30px "IBM Plex Sans Arabic", sans-serif' : '600 24px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(
        `العظمى ${data.weather.highC}° · الصغرى ${data.weather.lowC}° · رطوبة ${data.weather.humidity}% · رياح ${data.weather.windKmh} كم/س`,
        width - 110,
        y + (scope === 'weather' ? 310 : 185),
      );
      y += cardH + 28;
    }

    // Rates block
    if ((scope === 'all' || scope === 'rates') && data.rates.length > 0) {
      const rowH = scope === 'rates' ? 92 : 58;
      const cardH = 92 + data.rates.length * rowH;
      drawCard(y, cardH, '#34d399');
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '800 28px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText('أسعار العملات مقابل الجنيه المصري', width - 110, y + 56);

      let ry = y + (scope === 'rates' ? 132 : 112);
      for (const r of data.rates) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f1f5f9';
        ctx.font = scope === 'rates' ? '700 34px "IBM Plex Sans Arabic", sans-serif' : '700 26px "IBM Plex Sans Arabic", sans-serif';
        ctx.fillText(`${r.labelAr} (${r.code})`, width - 110, ry);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#34d399';
        ctx.font = scope === 'rates' ? '800 38px "Alexandria", sans-serif' : '800 30px "Alexandria", sans-serif';
        ctx.fillText(`${r.egp.toFixed(2)} ج.م`, 110, ry);

        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(110, ry + 18);
        ctx.lineTo(width - 110, ry + 18);
        ctx.stroke();

        ry += rowH;
      }
      ctx.textAlign = 'right';
      y += cardH + 28;
    }

    // Gold block
    if ((scope === 'all' || scope === 'gold') && data.gold) {
      const items = [
        { label: 'ذهب عيار 24', val: `${data.gold.egp24.toLocaleString('en-US')} ج.م/جم` },
        { label: 'ذهب عيار 21', val: `${data.gold.egp21.toLocaleString('en-US')} ج.م/جم` },
        { label: 'ذهب عيار 18', val: `${data.gold.egp18.toLocaleString('en-US')} ج.م/جم` },
        { label: 'الأوقية عالمياً', val: `$${data.gold.xauUsd.toLocaleString('en-US')}` },
      ];
      const rowH = scope === 'gold' ? 102 : 52;
      const cardH = 92 + items.length * rowH;
      drawCard(y, cardH, '#f5d061');
      ctx.fillStyle = '#f5d061';
      ctx.font = '800 28px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText('أسعار الذهب العالمي (تقريبي بالجنيه)', width - 110, y + 56);

      let gy = y + (scope === 'gold' ? 136 : 112);
      for (const it of items) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f1f5f9';
        ctx.font = scope === 'gold' ? '700 34px "IBM Plex Sans Arabic", sans-serif' : '700 25px "IBM Plex Sans Arabic", sans-serif';
        ctx.fillText(it.label, width - 110, gy);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f5d061';
        ctx.font = scope === 'gold' ? '800 38px "Alexandria", sans-serif' : '800 28px "Alexandria", sans-serif';
        ctx.fillText(it.val, 110, gy);

        gy += rowH;
      }
      ctx.textAlign = 'right';
    }

    // Footer credit
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 24px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('بتطوير :- محمد رمضان الحرباوي', width - 64, height - 54);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '600 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('تحديث مباشر لحظة بلحظة', 64, height - 54);

    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function MarketShareModal({
  open,
  data,
  initialScope,
  onClose,
}: MarketShareModalProps) {
  const [scope, setScope] = useState<MarketShareScope>(initialScope);
  const [copied, setCopied] = useState(false);
  const [cardStatus, setCardStatus] = useState<'idle' | 'busy' | 'done'>('idle');

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope, open]);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined' || !data) return '';
    return `${window.location.origin}/?city=${encodeURIComponent(data.city.id)}`;
  }, [data]);

  const shareText = useMemo(() => {
    if (!data) return '';
    return buildMarketShareText(data, scope, shareUrl);
  }, [data, scope, shareUrl]);

  if (!open || !data) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) {
      await handleCopy();
      return;
    }
    try {
      const blob = await renderMarketCardBlob(data, scope);
      if (blob) {
        const file = new File([blob], `market-${scope}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'الطقس والأسعار اليوم', text: shareText, files: [file] });
          return;
        }
      }
      await navigator.share({ title: 'الطقس والأسعار اليوم', text: shareText });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleDownloadCard = async () => {
    setCardStatus('busy');
    try {
      const blob = await renderMarketCardBlob(data, scope);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `egypt-${scope}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setCardStatus('done');
      setTimeout(() => setCardStatus('idle'), 2600);
    } finally {
      setCardStatus((s) => (s === 'busy' ? 'idle' : s));
    }
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-navy text-white px-5 py-4 flex items-center justify-between border-b-2 border-accent">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-5 h-5 text-gold" />
            <div>
              <h2 className="font-display text-base font-extrabold">مشاركة الطقس والأسعار</h2>
              <p className="text-[11px] text-slate-300">كنص منسّق أو صورة كارت جاهزة لواتساب وفيسبوك</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Scope Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'weather', label: 'الطقس' },
              { id: 'rates', label: 'العملات' },
              { id: 'gold', label: 'الذهب' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id)}
                className={`h-9 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                  scope === item.id
                    ? 'bg-accent text-white border-accent'
                    : 'bg-slate-50 dark:bg-slate-800 text-navy dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-accent'
                }`}
              >
                {item.id === 'weather' && <Sun className="w-3.5 h-3.5" />}
                {item.id === 'gold' && <Coins className="w-3.5 h-3.5" />}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Text Preview */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 max-h-52 overflow-y-auto">
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {shareText}
            </pre>
          </div>

          {/* Download / Share Image Card */}
          <button
            type="button"
            onClick={() => void handleDownloadCard()}
            disabled={cardStatus === 'busy'}
            className="w-full h-11 rounded-xl bg-navy hover:bg-navy-light text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 border border-gold/30"
          >
            {cardStatus === 'busy' ? (
              <Loader2 className="w-4 h-4 animate-spin text-gold" />
            ) : cardStatus === 'done' ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <ImageIcon className="w-4 h-4 text-gold" />
            )}
            <span>
              {cardStatus === 'busy'
                ? 'جاري تجهيز صورة النشرة...'
                : cardStatus === 'done'
                ? 'تم تحميل صورة النشرة بنجاح!'
                : 'تحميل صورة كارت جاهزة للحالات والمنشورات (PNG)'}
            </span>
            {cardStatus === 'idle' && <Download className="w-4 h-4 opacity-80" />}
          </button>

          {/* Direct Share Channels */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="h-10 rounded-lg bg-navy/10 dark:bg-white/10 text-navy dark:text-white hover:bg-navy hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة</span>
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>واتساب</span>
            </a>
            <a
              href={tgHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 rounded-lg bg-[#0088cc] hover:bg-[#0077b3] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>تيليجرام</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-accent text-navy dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ النص'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
