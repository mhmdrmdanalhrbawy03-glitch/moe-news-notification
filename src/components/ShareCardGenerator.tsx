import { useState } from 'react';
import { Check, Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import { getCategoryColor } from '../lib/categoryMeta';
import { formatArabicToday } from '../lib/newsUtils';

interface ShareCardGeneratorProps {
  title: string;
  category: string;
  source: string;
  image?: string;
}

function wrapArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (words.length > 0 && lines.length === maxLines) {
    const consumed = lines.join(' ').split(/\s+/).length;
    if (consumed < words.length) {
      lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
    }
  }
  return lines;
}

function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export function ShareCardGenerator({
  title,
  category,
  source,
  image,
}: ShareCardGeneratorProps) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'done'>('idle');

  const handleDownloadCard = async () => {
    setStatus('busy');
    try {
      const width = 1080;
      const height = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Deep Navy editorial base
      ctx.fillStyle = '#071426';
      ctx.fillRect(0, 0, width, height);

      // Try loading CORS-safe photo via our own /api/og-image proxy
      let imgEl: HTMLImageElement | null = null;
      if (image && /^https?:\/\//i.test(image)) {
        imgEl = await loadCorsImage(`/api/og-image?url=${encodeURIComponent(image)}`);
      } else if (image && image.startsWith('/')) {
        imgEl = await loadCorsImage(image);
      }
      if (!imgEl) {
        imgEl = await loadCorsImage('/images/egypt_ministry_editorial_1798095424579.jpg');
      }

      // Draw hero image in top ~60%
      if (imgEl) {
        const imgAreaH = 780;
        const scale = Math.max(width / imgEl.width, imgAreaH / imgEl.height);
        const sw = width / scale;
        const sh = imgAreaH / scale;
        const sx = (imgEl.width - sw) / 2;
        const sy = (imgEl.height - sh) / 2;
        ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, width, imgAreaH);
      }

      // Smooth gradient overlay into navy canvas
      const grad = ctx.createLinearGradient(0, 420, 0, 820);
      grad.addColorStop(0, 'rgba(7, 20, 38, 0.08)');
      grad.addColorStop(1, 'rgba(7, 20, 38, 1)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 420, width, 400);

      // Top crimson accent bar
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(0, 0, width, 16);

      // Subtle dark scrim for top pill readability
      ctx.fillStyle = 'rgba(7, 20, 38, 0.65)';
      ctx.beginPath();
      ctx.roundRect(width - 280, 48, 224, 58, 14);
      ctx.fill();

      ctx.direction = 'rtl';
      ctx.textAlign = 'right';

      // Brand watermark top right
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 30px "Alexandria", "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText('بوابة الأخبار', width - 78, 88);

      // Category badge
      const catColor = getCategoryColor(category);
      ctx.font = '800 28px "IBM Plex Sans Arabic", sans-serif';
      const catWidth = Math.max(150, ctx.measureText(category).width + 56);
      ctx.fillStyle = catColor;
      ctx.beginPath();
      ctx.roundRect(width - 64 - catWidth, 740, catWidth, 58, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(category, width - 92, 779);

      // Bold headline
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 54px "Alexandria", "IBM Plex Sans Arabic", sans-serif';
      const lines = wrapArabicLines(ctx, title, width - 128, 4);
      let y = 890;
      for (const line of lines) {
        ctx.fillText(line, width - 64, y);
        y += 82;
      }

      // Gold divider line
      ctx.fillStyle = '#c9971c';
      ctx.fillRect(width - 220, height - 156, 156, 6);

      // Footer metadata
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 26px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(`المصدر: ${source || 'بوابة الأخبار'} · ${formatArabicToday()}`, width - 64, height - 92);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 22px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText('بتطوير :- محمد رمضان الحرباوي', width - 64, height - 50);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `news-card-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      setStatus('done');
      setTimeout(() => setStatus('idle'), 2600);
    } catch {
      setStatus('idle');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownloadCard()}
      disabled={status === 'busy'}
      className="w-full h-10 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 border border-gold/30"
    >
      {status === 'busy' ? (
        <Loader2 className="w-4 h-4 animate-spin text-gold" />
      ) : status === 'done' ? (
        <Check className="w-4 h-4 text-emerald-400" />
      ) : (
        <ImageIcon className="w-4 h-4 text-gold" />
      )}
      <span>
        {status === 'busy'
          ? 'جاري تجهيز صورة الخبر...'
          : status === 'done'
          ? 'تم تحميل بطاقة الخبر بنجاح!'
          : 'تحميل بطاقة الخبر كصورة جاهزة للحالات'}
      </span>
      {status === 'idle' && <Download className="w-3.5 h-3.5 opacity-80" />}
    </button>
  );
}
