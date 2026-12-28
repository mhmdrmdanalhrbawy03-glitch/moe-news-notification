import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Headphones,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { NewsArticle } from '../../types';

interface AudioBriefingBarProps {
  open: boolean;
  articles: NewsArticle[];
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

const SPEEDS = [1, 1.25, 1.5] as const;

export function AudioBriefingBar({
  open,
  articles,
  onClose,
  onOpenArticle,
}: AudioBriefingBarProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const activeRef = useRef(true);
  const playingRef = useRef(false);

  const items = articles.slice(0, 8);
  const current = items[index];
  const speed = SPEEDS[speedIdx];

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakAt = useCallback(
    (targetIdx: number, rate: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const art = items[targetIdx];
      if (!art) return;

      stopSpeech();
      const text = `الخبر رقم ${targetIdx + 1} من قسم ${art.category}. ${art.title}. ${art.excerpt || ''}`.trim();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ar-EG';
      utter.rate = rate;

      const voices = window.speechSynthesis.getVoices();
      const arVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arVoice) utter.voice = arVoice;

      utter.onend = () => {
        if (!activeRef.current || !playingRef.current) return;
        if (targetIdx + 1 < items.length) {
          setIndex(targetIdx + 1);
        } else {
          playingRef.current = false;
          setPlaying(false);
        }
      };

      utter.onerror = () => {
        if (!activeRef.current) return;
        playingRef.current = false;
        setPlaying(false);
      };

      window.speechSynthesis.speak(utter);
    },
    [items, stopSpeech],
  );

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      playingRef.current = false;
      stopSpeech();
    };
  }, [stopSpeech]);

  useEffect(() => {
    if (open && items.length > 0) {
      setIndex(0);
      playingRef.current = true;
      setPlaying(true);
    } else if (!open) {
      playingRef.current = false;
      setPlaying(false);
      stopSpeech();
    }
  }, [open, items.length, stopSpeech]);

  useEffect(() => {
    if (!open || !playing || !current) return;
    speakAt(index, speed);
  }, [open, playing, index, speed, current, speakAt]);

  if (!open || !current) return null;

  const togglePlay = () => {
    if (playing) {
      playingRef.current = false;
      setPlaying(false);
      stopSpeech();
    } else {
      playingRef.current = true;
      setPlaying(true);
    }
  };

  const handleClose = () => {
    playingRef.current = false;
    setPlaying(false);
    stopSpeech();
    onClose();
  };

  return (
    <div className="fixed bottom-16 lg:bottom-0 inset-x-0 z-40 bg-[#fbf9f5]/98 dark:bg-[#1a1918]/98 backdrop-blur-md border-t-2 border-accent shadow-2xl no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
        {/* Progress & Headline */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-accent flex items-center gap-2 tabular-nums">
              <span>النشرة الصوتية</span>
              <span className="text-stone-400">·</span>
              <span className="text-stone-500 dark:text-stone-400">
                {index + 1} / {items.length} · {current.category}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onOpenArticle(current)}
              className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-50 hover:text-accent truncate block max-w-full text-right cursor-pointer"
              title="اقرأ تفاصيل الخبر"
            >
              {current.title}
            </button>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => {
              if (index > 0) setIndex((i) => i - 1);
            }}
            className="w-8 h-8 rounded-md border border-stone-300 dark:border-stone-700 inline-flex items-center justify-center text-stone-700 dark:text-stone-200 hover:border-accent cursor-pointer disabled:opacity-40"
            aria-label="الخبر السابق"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            className="w-9 h-9 rounded-full bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 inline-flex items-center justify-center hover:bg-accent dark:hover:bg-accent dark:hover:text-white transition-colors cursor-pointer"
            aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            disabled={index >= items.length - 1}
            onClick={() => {
              if (index < items.length - 1) setIndex((i) => i + 1);
            }}
            className="w-8 h-8 rounded-md border border-stone-300 dark:border-stone-700 inline-flex items-center justify-center text-stone-700 dark:text-stone-200 hover:border-accent cursor-pointer disabled:opacity-40"
            aria-label="الخبر التالي"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSpeedIdx((s) => (s + 1) % SPEEDS.length)}
            className="h-8 px-2 rounded-md border border-stone-300 dark:border-stone-700 text-[11px] font-bold text-stone-700 dark:text-stone-200 hover:border-accent cursor-pointer tabular-nums"
            title="تغيير سرعة القراءة"
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-md text-stone-500 hover:text-accent inline-flex items-center justify-center cursor-pointer"
            aria-label="إغلاق النشرة الصوتية"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
