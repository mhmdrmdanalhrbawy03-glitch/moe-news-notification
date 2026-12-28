import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileText,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { getCategoryColor } from '../../lib/categoryMeta';
import { formatRelativeArabic } from '../../lib/newsUtils';
import { NEWS_CATEGORIES, NewsArticle } from '../../types';
import { NewsImage } from '../NewsImage';

interface NewsStoriesStripProps {
  articles: NewsArticle[];
  bookmarkedIdSet: Set<string>;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
}

const SEEN_STORIES_KEY = 'moe-news-seen-stories';
const STORY_DURATION_MS = 6500;

function readSeenIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(SEEN_STORIES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function NewsStoriesStrip({
  articles,
  bookmarkedIdSet,
  onOpenArticle,
  onToggleBookmark,
}: NewsStoriesStripProps) {
  const [seenIds, setSeenIds] = useState<Set<string>>(() => readSeenIds());
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  // Pick the single freshest lead story per active category (up to 12)
  const stories = useMemo(() => {
    const list: NewsArticle[] = [];
    for (const cat of NEWS_CATEGORIES) {
      const match = articles.find((a) => a.category === cat);
      if (match) list.push(match);
      if (list.length >= 12) break;
    }
    return list;
  }, [articles]);

  const markSeen = (id: string) => {
    setSeenIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(SEEN_STORIES_KEY, JSON.stringify(Array.from(next).slice(-120)));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const openStory = (idx: number) => {
    setActiveIdx(idx);
    setPaused(false);
    setProgress(0);
    if (stories[idx]) markSeen(stories[idx].id);
  };

  const goNext = () => {
    if (activeIdx === null) return;
    if (activeIdx < stories.length - 1) {
      openStory(activeIdx + 1);
    } else {
      setActiveIdx(null);
    }
  };

  const goPrev = () => {
    if (activeIdx === null) return;
    if (activeIdx > 0) openStory(activeIdx - 1);
  };

  // Auto-advance progress bar when viewer is open
  useEffect(() => {
    if (activeIdx === null || paused) return;
    const stepMs = 80;
    const delta = (stepMs / STORY_DURATION_MS) * 100;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + delta >= 100) {
          goNext();
          return 0;
        }
        return prev + delta;
      });
    }, stepMs);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, paused, stories.length]);

  // Keyboard navigation + body scroll lock
  useEffect(() => {
    if (activeIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIdx(null);
      else if (e.key === 'ArrowLeft') goNext();
      else if (e.key === 'ArrowRight') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, stories.length]);

  if (stories.length < 3) return null;

  const activeStory = activeIdx !== null ? stories[activeIdx] : null;

  return (
    <>
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xs sm:text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            <span>موجز اليوم السريع (ستوري)</span>
          </h2>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            اضغط على أي قسم للتصفح المتتابع
          </span>
        </div>

        <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
          {stories.map((story, idx) => {
            const seen = seenIds.has(story.id);
            const catColor = getCategoryColor(story.category);
            return (
              <button
                key={`story-${story.id}`}
                type="button"
                onClick={() => openStory(idx)}
                className="w-[104px] sm:w-[116px] shrink-0 flex flex-col items-center gap-1.5 group cursor-pointer"
              >
                <div
                  className={`w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full p-[3px] transition-transform group-hover:scale-105 ${
                    seen ? 'bg-slate-300 dark:bg-slate-700' : 'bg-gradient-to-tr from-accent via-gold to-red-400'
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden border-2 border-white dark:border-[#08121f] bg-slate-200 dark:bg-slate-800">
                    <NewsImage
                      src={story.image}
                      alt={story.title}
                      category={story.category}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <span
                  className="text-[11px] font-extrabold text-center line-clamp-1 px-1"
                  style={{ color: seen ? undefined : catColor }}
                >
                  {story.category}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Fullscreen RTL Story Viewer Modal */}
      {activeStory && activeIdx !== null && (
        <div
          className="fixed inset-0 z-[70] bg-black/92 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveIdx(null)}
        >
          <div
            className="relative w-full max-w-md h-[88vh] max-h-[760px] rounded-2xl overflow-hidden bg-navy shadow-2xl border border-white/15 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background Photo */}
            <NewsImage
              src={activeStory.image}
              alt={activeStory.title}
              category={activeStory.category}
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/25 to-black/95" />

            {/* Top Progress Segments + Controls */}
            <div className="relative z-10 p-3.5 space-y-3">
              <div className="flex items-center gap-1">
                {stories.map((s, i) => (
                  <div key={s.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                    <div
                      className="h-full bg-white transition-all duration-75"
                      style={{
                        width: i < activeIdx ? '100%' : i === activeIdx ? `${progress}%` : '0%',
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-2.5 py-0.5 rounded text-[11px] font-extrabold shrink-0"
                    style={{ backgroundColor: getCategoryColor(activeStory.category) }}
                  >
                    {activeStory.category}
                  </span>
                  <span className="text-xs font-bold text-white/90 truncate">{activeStory.source}</span>
                  <span className="text-[11px] text-white/60 tabular-nums shrink-0">
                    · {formatRelativeArabic(activeStory.pubDate)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white cursor-pointer"
                    aria-label={paused ? 'تشغيل' : 'إيقاف مؤقت'}
                  >
                    {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIdx(null)}
                    className="p-1.5 rounded-full bg-black/40 hover:bg-accent text-white cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tap Zones for Prev / Next */}
            <button
              type="button"
              onClick={goPrev}
              disabled={activeIdx === 0}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer disabled:opacity-20"
              aria-label="السابق"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer"
              aria-label="التالي"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Bottom Headline & CTA */}
            <div className="relative z-10 p-5 space-y-3 text-white">
              <h3 className="font-display text-xl font-extrabold leading-snug">
                {activeStory.title}
              </h3>
              {activeStory.excerpt && (
                <p className="text-xs sm:text-sm text-white/85 leading-relaxed line-clamp-3">
                  {activeStory.excerpt}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = activeStory;
                    setActiveIdx(null);
                    onOpenArticle(target);
                  }}
                  className="flex-1 h-10 rounded-xl bg-accent hover:bg-accent-dark text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>اقرأ المقال الكامل</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(activeStory)}
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                    bookmarkedIdSet.has(activeStory.id)
                      ? 'bg-gold border-gold text-navy'
                      : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                  }`}
                  aria-label="حفظ الخبر"
                >
                  <Bookmark
                    className={`w-4 h-4 ${bookmarkedIdSet.has(activeStory.id) ? 'fill-current' : ''}`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
