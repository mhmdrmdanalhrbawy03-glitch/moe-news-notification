import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

interface BreakingBarProps {
  headlines: string[];
  onHeadlineClick: (headline: string) => void;
}

export function BreakingBar({ headlines, onHeadlineClick }: BreakingBarProps) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const count = headlines.length;

  useEffect(() => {
    if (count <= 1 || paused || hovered) return;
    const t = setInterval(() => {
      setIdx((prev) => (prev + 1) % count);
    }, 4800);
    return () => clearInterval(t);
  }, [count, paused, hovered]);

  if (count === 0) return null;
  const currentIdx = idx % count;
  const current = headlines[currentIdx];

  return (
    <div
      className="bg-stone-100/90 dark:bg-[#161514] text-stone-900 dark:text-stone-100 border-b border-stone-200 dark:border-stone-800"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-3">
        <span className="px-2 py-0.5 rounded bg-accent text-white text-[11px] font-extrabold whitespace-nowrap shrink-0">
          عاجل
        </span>
        <button
          key={`${currentIdx}-${current.slice(0, 10)}`}
          type="button"
          onClick={() => onHeadlineClick(current)}
          className="flex-1 min-w-0 text-right text-xs sm:text-[13px] font-semibold text-stone-800 dark:text-stone-200 hover:text-accent truncate cursor-pointer animate-slide-in"
        >
          {current}
        </button>
        {count > 1 && (
          <div className="flex items-center gap-0.5 shrink-0 text-stone-500 dark:text-stone-400">
            <span className="hidden sm:inline text-[11px] font-semibold tabular-nums ml-1.5">
              {currentIdx + 1} / {count}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="p-1 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
              aria-label={paused ? 'تشغيل الشريط' : 'إيقاف مؤقت'}
              title={paused ? 'تشغيل الشريط' : 'إيقاف مؤقت'}
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setIdx((prev) => (prev - 1 + count) % count)}
              className="p-1 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
              aria-label="الخبر السابق"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIdx((prev) => (prev + 1) % count)}
              className="p-1 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
              aria-label="الخبر التالي"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
