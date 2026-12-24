import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pin } from 'lucide-react';
import { formatRelativeArabic } from '../lib/newsUtils';
import { NewsArticle } from '../types';
import { NewsImage } from './NewsImage';

interface HeroCarouselProps {
  slides: NewsArticle[];
  pinnedSet: Set<string>;
  onSelectArticle: (article: NewsArticle) => void;
}

export function HeroCarousel({ slides, pinnedSet, onSelectArticle }: HeroCarouselProps) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  useEffect(() => {
    if (count <= 1 || hovered) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 6500);
    return () => clearInterval(timer);
  }, [count, hovered]);

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;
  const active = slides[index] || slides[0];
  const isPinned = Boolean(active.isPinned) || pinnedSet.has(active.id);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 42) return;
    // RTL-natural swipe: swipe right moves next, swipe left moves previous
    if (delta > 0) {
      setIndex((prev) => (prev + 1) % count);
    } else {
      setIndex((prev) => (prev - 1 + count) % count);
    }
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative rounded-xl overflow-hidden bg-navy aspect-[16/10] sm:aspect-[16/9] lg:h-full lg:min-h-[410px] group border border-slate-200 dark:border-slate-800 shadow-sm"
    >
      <NewsImage
        src={active.image}
        alt={active.title}
        category={active.category}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />

      {/* Strong Deep Navy broadcast scrim */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#0b192c] via-[#0b192c]/50 to-[#0b192c]/10"
        aria-hidden="true"
      />

      {/* Top row: category & pinned indicator */}
      <div className="absolute top-4 right-4 left-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded bg-accent text-white text-xs font-extrabold shadow">
            {active.category}
          </span>
          {isPinned && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-navy/85 border border-white/20 text-white text-xs font-bold backdrop-blur-sm">
              <Pin className="w-3 h-3" />
              مثبت
            </span>
          )}
        </div>

        {/* Slide Arrows */}
        {count > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + count) % count)}
              className="w-9 h-9 rounded-full bg-slate-950/65 text-white hover:bg-accent transition-colors flex items-center justify-center backdrop-blur-sm cursor-pointer"
              aria-label="الخبر السابق"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % count)}
              className="w-9 h-9 rounded-full bg-slate-950/65 text-white hover:bg-accent transition-colors flex items-center justify-center backdrop-blur-sm cursor-pointer"
              aria-label="الخبر التالي"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom editorial overlay */}
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 space-y-2.5">
        <p className="text-xs font-semibold text-white/80">
          {active.source} · <span className="tabular-nums">{formatRelativeArabic(active.pubDate)}</span>
        </p>

        <h2 className="font-display text-xl sm:text-2xl lg:text-[28px] font-extrabold text-white leading-snug">
          <button
            type="button"
            onClick={() => onSelectArticle(active)}
            className="text-right hover:text-red-200 transition-colors cursor-pointer line-clamp-2"
          >
            {active.title}
          </button>
        </h2>

        {active.excerpt && (
          <p className="hidden sm:block text-sm text-white/80 leading-relaxed line-clamp-2 max-w-2xl">
            {active.excerpt}
          </p>
        )}

        {/* Dots */}
        {count > 1 && (
          <div className="flex items-center gap-1.5 pt-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`عرض الخبر ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === index ? 'w-7 bg-accent' : 'w-2.5 bg-white/45 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
