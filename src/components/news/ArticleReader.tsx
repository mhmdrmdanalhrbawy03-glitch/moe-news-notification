import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Flame,
  Lightbulb,
  MessageSquare,
  Pause,
  Play,
  Printer,
  Send,
  Sparkles,
  Square,
  ThumbsUp,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { estimateReadingMinutes, getCategoryColor } from '../../lib/categoryMeta';
import { formatRelativeArabic, formatTimestampArabic } from '../../lib/newsUtils';
import { buildArticleShareUrl } from '../../lib/shareUtils';
import { adjustCommentCounter } from '../../services/analyticsService';
import { fetchFullArticle } from '../../services/articleService';
import {
  addArticleComment,
  deleteComment,
  fetchArticleComments,
} from '../../services/firestoreService';
import { CommentItem, ExtractedArticle, NewsArticle, SCHEMA_LIMITS } from '../../types';
import { NewsImage } from '../NewsImage';
import { ShareButtons } from '../ShareButtons';

interface ArticleReaderProps {
  article: NewsArticle | null;
  allArticles: NewsArticle[];
  isBookmarked: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  onSelectRelated: (article: NewsArticle) => void;
  onClose: () => void;
}

const FONT_SCALE_KEY = 'moe-news-font-scale';
const REACTIONS_KEY = 'moe-news-article-reactions';

type ReactionKind = 'useful' | 'important' | 'inspiring';

function readReactionsMap(): Record<string, ReactionKind> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(REACTIONS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ReactionKind>) : {};
  } catch {
    return {};
  }
}

const FONT_SCALES = [
  { id: 'sm', label: 'A-', cls: 'text-[15px] leading-[1.95]' },
  { id: 'md', label: 'A', cls: 'text-[17px] leading-[2.05]' },
  { id: 'lg', label: 'A+', cls: 'text-[19.5px] leading-[2.15]' },
] as const;

type FontScaleId = (typeof FONT_SCALES)[number]['id'];

function readInitialFontScale(): FontScaleId {
  if (typeof window === 'undefined') return 'md';
  try {
    const saved = localStorage.getItem(FONT_SCALE_KEY);
    if (saved === 'sm' || saved === 'md' || saved === 'lg') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'md';
}

export function ArticleReader({
  article,
  allArticles,
  isBookmarked,
  onToggleBookmark,
  onSelectRelated,
  onClose,
}: ArticleReaderProps) {
  const { user, profileMeta, isAdmin, openAuthModal } = useAuth();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [fontScale, setFontScale] = useState<FontScaleId>(() => readInitialFontScale());
  const [scrollProgress, setScrollProgress] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);
  const [reactionsMap, setReactionsMap] = useState<Record<string, ReactionKind>>(() => readReactionsMap());

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SCALE_KEY, fontScale);
    } catch {
      // Ignore storage errors
    }
  }, [fontScale]);

  // Full-article extraction state
  const [extracted, setExtracted] = useState<ExtractedArticle | null>(null);
  const [extracting, setExtracting] = useState(false);

  // Audio reader (SpeechSynthesis) state
  const [speechState, setSpeechState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [speechRate, setSpeechRate] = useState<1 | 1.25 | 1.5>(1);
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [commentFeedback, setCommentFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Lock background page scroll while reader modal is open
  useEffect(() => {
    if (!article) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [article]);

  // Reset scroll & stop speech when switching articles or closing
  useEffect(() => {
    setScrollProgress(0);
    setCopiedBody(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    if (speechSupported) {
      window.speechSynthesis.cancel();
      setSpeechState('idle');
    }
    return () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [article?.id, speechSupported]);

  // Fetch full article text from source server-side when not already provided
  useEffect(() => {
    if (!article) {
      setExtracted(null);
      return;
    }
    if (article.isCustom || (article.body && article.body.trim().length > 220)) {
      setExtracted(null);
      setExtracting(false);
      return;
    }
    let active = true;
    setExtracted(null);
    setExtracting(true);
    fetchFullArticle(article.link)
      .then((res) => {
        if (active) setExtracted(res);
      })
      .finally(() => {
        if (active) setExtracting(false);
      });
    return () => {
      active = false;
    };
  }, [article]);

  // Load comments
  useEffect(() => {
    if (!article) return;
    let active = true;
    setLoadingComments(true);
    setCommentFeedback(null);
    fetchArticleComments(article.id, isAdmin)
      .then((list) => {
        if (active) setComments(list);
      })
      .finally(() => {
        if (active) setLoadingComments(false);
      });
    return () => {
      active = false;
    };
  }, [article, isAdmin]);

  const currentIdx = useMemo(() => {
    if (!article) return -1;
    return allArticles.findIndex((a) => a.id === article.id);
  }, [article, allArticles]);

  const prevArticle = currentIdx > 0 ? allArticles[currentIdx - 1] : null;
  const nextArticle =
    currentIdx >= 0 && currentIdx < allArticles.length - 1 ? allArticles[currentIdx + 1] : null;

  // ESC to close & Arrow keys for previous/next article (RTL: Right=Prev, Left=Next)
  useEffect(() => {
    if (!article) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && prevArticle) {
        onSelectRelated(prevArticle);
      } else if (e.key === 'ArrowLeft' && nextArticle) {
        onSelectRelated(nextArticle);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [article, prevArticle, nextArticle, onSelectRelated, onClose]);

  const relatedStories = useMemo(() => {
    if (!article) return [];
    const tokens = article.title
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['وزارة', 'التربية', 'والتعليم', 'مصر', 'اليوم', 'العام', 'الدراسي'].includes(w));

    return allArticles
      .filter((a) => a.id !== article.id)
      .map((a) => {
        let score = 0;
        if (a.category === article.category) score += 2;
        if (a.fullTextReady) score += 2;
        for (const t of tokens) {
          if (a.title.includes(t)) score += 3;
        }
        return { art: a, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.art);
  }, [article, allArticles]);

  const fullTextAlternative = useMemo(() => {
    if (!article) return [];
    const tokens = article.title
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['وزارة', 'التربية', 'والتعليم', 'مصر', '2026', '2027'].includes(w));

    return allArticles
      .filter((a) => a.id !== article.id && a.fullTextReady)
      .map((a) => {
        let score = a.category === article.category ? 2 : 0;
        for (const t of tokens) {
          if (a.title.includes(t)) score += 3;
        }
        return { art: a, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map((x) => x.art);
  }, [article, allArticles]);

  if (!article) return null;

  // Choose richest available content
  const customParagraphs = (article.body || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const paragraphs =
    customParagraphs.length > 0
      ? customParagraphs
      : extracted && extracted.paragraphs.length > 0
      ? extracted.paragraphs
      : (article.excerpt || '')
          .split(/\n+/)
          .map((p) => p.trim())
          .filter(Boolean);

  const isFullArticleShown =
    customParagraphs.length > 1 || Boolean(extracted?.fullAvailable && extracted.paragraphs.length > 0);
  const fullTextJoined = paragraphs.join(' ');
  const wordCount = extracted?.wordCount || fullTextJoined.split(/\s+/).filter(Boolean).length;
  const readMins = extracted?.readingMinutes || estimateReadingMinutes(fullTextJoined || article.title);
  const remainingMins = Math.max(1, Math.ceil(readMins * (1 - scrollProgress / 100)));
  const highlights = extracted?.highlights || [];
  const heroImg = (extracted?.leadImage && extracted.leadImage.startsWith('https://') ? extracted.leadImage : '') || article.image;
  const activeScaleClass = FONT_SCALES.find((s) => s.id === fontScale)?.cls || FONT_SCALES[1].cls;

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const total = el.scrollHeight - el.clientHeight;
    if (total <= 0) {
      setScrollProgress(0);
      return;
    }
    setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / total) * 100)));
  };

  const speakWithRate = (rate: 1 | 1.25 | 1.5) => {
    if (!speechSupported) return;
    const textToRead = `${article.title}. ${paragraphs.slice(0, 12).join('. ')}`;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(textToRead);
    utter.lang = 'ar-EG';
    utter.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) => v.lang.startsWith('ar'));
    if (arabicVoice) utter.voice = arabicVoice;
    utter.onend = () => setSpeechState('idle');
    utter.onerror = () => setSpeechState('idle');
    window.speechSynthesis.speak(utter);
    setSpeechState('playing');
  };

  const handleToggleSpeech = () => {
    if (!speechSupported) return;
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
      setSpeechState('paused');
      return;
    }
    if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
      return;
    }
    speakWithRate(speechRate);
  };

  const handleStopSpeech = () => {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setSpeechState('idle');
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    setCommentFeedback(null);
    try {
      await addArticleComment(article.id, commentText, profileMeta?.displayName);
      void adjustCommentCounter(1, {
        id: article.id,
        title: article.title,
        textPreview: commentText.trim(),
      });
      setCommentText('');
      const refreshed = await fetchArticleComments(article.id, isAdmin);
      setComments(refreshed);
      setCommentFeedback({ ok: true, text: 'تم نشر تعليقك بنجاح.' });
    } catch (err) {
      setCommentFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'تعذر نشر التعليق. تأكد من تسجيل الدخول بحساب موثق.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setDeletingCommentId(commentId);
    setCommentFeedback(null);
    try {
      await deleteComment(commentId);
      void adjustCommentCounter(-1);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentFeedback({ ok: true, text: 'تم حذف التعليق بنجاح.' });
    } catch (err) {
      setCommentFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'تعذر حذف التعليق.',
      });
    } finally {
      setDeletingCommentId(null);
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="fixed inset-0 z-50 overflow-y-auto bg-navy/80 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      {/* Reading Progress Bar pinned at top of viewport */}
      <div className="fixed top-0 inset-x-0 z-[60] h-1 bg-white/10 no-print">
        <div
          className="h-full bg-gradient-to-l from-accent via-red-400 to-gold transition-all duration-100"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <div className="min-h-full flex justify-center p-0 sm:p-6 md:p-8">
        <article
          className="w-full max-w-4xl bg-white dark:bg-[#0b1628] sm:rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Sticky Editorial Reader Header */}
          <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-7 py-3 bg-navy text-white border-b border-white/10 no-print">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 min-w-0">
              <span
                className="px-2.5 py-0.5 rounded font-extrabold text-white shrink-0"
                style={{ backgroundColor: getCategoryColor(article.category) }}
              >
                {article.category}
              </span>
              <span className="truncate">{article.source}</span>
              <span aria-hidden="true" className="hidden sm:inline text-white/40">·</span>
              <span className="hidden sm:inline-flex items-center gap-1 tabular-nums text-slate-300 shrink-0">
                <Clock className="w-3.5 h-3.5" />
                {scrollProgress >= 95
                  ? 'اكتملت القراءة'
                  : scrollProgress > 5
                  ? `متبقي ${remainingMins} د`
                  : `${readMins} د قراءة`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Font size control */}
              <div className="inline-flex items-center rounded-lg bg-navy-light border border-white/15 p-0.5">
                <Type className="w-3.5 h-3.5 text-slate-400 mx-1.5 hidden sm:block" />
                {FONT_SCALES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setFontScale(sc.id)}
                    className={`px-2 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                      fontScale === sc.id
                        ? 'bg-white text-navy'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setFocusMode((f) => !f)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                  focusMode
                    ? 'bg-gold text-navy border-gold'
                    : 'bg-navy-light border-white/15 text-slate-200 hover:text-white'
                }`}
                title="وضع القراءة الهادئة"
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تركيز</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="p-2 rounded-lg bg-navy-light border border-white/15 text-slate-200 hover:text-white cursor-pointer hidden sm:inline-flex"
                title="طباعة المقال"
              >
                <Printer className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-accent hover:bg-accent-dark text-white cursor-pointer transition-colors"
                aria-label="إغلاق المقال"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Editorial Cover Image */}
          {!focusMode && (
          <div className="aspect-[16/9] max-h-[440px] w-full bg-navy relative overflow-hidden">
            <NewsImage
              src={heroImg}
              alt={article.title}
              category={article.category}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071426]/90 via-transparent to-transparent" />
            <div className="absolute bottom-4 right-5 left-5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/90">
              <div className="flex items-center gap-2">
                {article.isBreaking && (
                  <span className="px-2.5 py-0.5 rounded bg-accent text-white font-extrabold">
                    عاجل
                  </span>
                )}
                {isFullArticleShown && !extracting && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-600/95 text-white font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    نص المقال الكامل ({wordCount} كلمة)
                  </span>
                )}
              </div>
              <span className="text-white/80 font-semibold">
                {extracted?.author ? `كتب: ${extracted.author}` : `المصدر: ${article.source}`}
              </span>
            </div>
          </div>
          )}

          {/* Article Container */}
          <div className="px-5 sm:px-10 md:px-12 py-7 sm:py-9 space-y-7">
            {/* Headline & Meta */}
            <header className="space-y-3 pb-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="font-bold text-navy dark:text-white">{article.source}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">نُشر {formatRelativeArabic(article.pubDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{readMins} دقائق قراءة</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl md:text-[34px] font-extrabold leading-[1.35] text-navy dark:text-white">
                {article.title}
              </h1>

              {/* Action & Audio Reader Toolbar */}
              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Audio Briefing (TTS) */}
                  {speechSupported && paragraphs.length > 0 && (
                    <div className="inline-flex items-center rounded-lg bg-navy text-white overflow-hidden">
                      <button
                        type="button"
                        onClick={handleToggleSpeech}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold hover:bg-navy-light cursor-pointer transition-colors"
                      >
                        {speechState === 'playing' ? (
                          <Pause className="w-3.5 h-3.5 text-gold" />
                        ) : speechState === 'paused' ? (
                          <Play className="w-3.5 h-3.5 text-gold" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 text-gold" />
                        )}
                        <span>
                          {speechState === 'playing'
                            ? 'إيقاف مؤقت'
                            : speechState === 'paused'
                            ? 'استكمال الاستماع'
                            : 'استمع للخبر'}
                        </span>
                      </button>
                      {speechState !== 'idle' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const nextRate: 1 | 1.25 | 1.5 =
                                speechRate === 1 ? 1.25 : speechRate === 1.25 ? 1.5 : 1;
                              setSpeechRate(nextRate);
                              if (speechState === 'playing' || speechState === 'paused') {
                                speakWithRate(nextRate);
                              }
                            }}
                            className="px-2 py-2 text-[11px] font-bold border-r border-white/15 hover:bg-navy-light cursor-pointer tabular-nums"
                            title="تغيير سرعة القراءة"
                          >
                            {speechRate}x
                          </button>
                          <button
                            type="button"
                            onClick={handleStopSpeech}
                            className="px-2 py-2 border-r border-white/15 hover:bg-accent cursor-pointer transition-colors"
                            title="إيقاف القراءة الصوتية"
                          >
                            <Square className="w-3 h-3 fill-current" />
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(article)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                      isBookmarked
                        ? 'bg-accent text-white border-accent'
                        : 'bg-white dark:bg-slate-900 text-navy dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-accent hover:text-accent'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                    <span>{isBookmarked ? 'محفوظ' : 'حفظ الخبر'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const text = [
                        article.title,
                        `(${article.source} · ${article.category})`,
                        '',
                        ...paragraphs,
                        '',
                        `اقرأ الخبر كاملاً داخل الموقع:\n${buildArticleShareUrl(article.id)}`,
                      ].join('\n');
                      try {
                        await navigator.clipboard.writeText(text);
                        setCopiedBody(true);
                        setTimeout(() => setCopiedBody(false), 2200);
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
                          setCopiedBody(true);
                          setTimeout(() => setCopiedBody(false), 2200);
                        } catch {
                          setCopiedBody(false);
                        }
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-navy dark:text-slate-100 hover:border-navy dark:hover:border-gold cursor-pointer transition-colors"
                    title="نسخ نص المقال كاملاً للمشاركة في الجروبات"
                  >
                    {copiedBody ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedBody ? 'تم نسخ النص' : 'نسخ النص'}</span>
                  </button>

                  <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    قراءة كاملة داخل الموقع
                  </span>
                </div>

                <ShareButtons
                  title={article.title}
                  articleId={article.id}
                  category={article.category}
                  image={heroImg}
                  source={article.source}
                />
              </div>
            </header>

            {/* Key Highlights Box (Auto-extracted real facts/dates/decisions) */}
            {highlights.length > 0 && (
              <section className="rounded-xl bg-[#faf8f3] dark:bg-navy-light/60 border border-gold/30 border-r-[4px] border-r-gold p-5 space-y-2.5">
                <h2 className="font-display text-sm font-extrabold text-navy dark:text-gold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-gold" />
                  أبرز ما جاء في الخبر
                </h2>
                <ul className="space-y-2 text-sm font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
                  {highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-gold/20 text-navy dark:text-gold text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {i + 1}
                      </span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Full Article Text Body */}
            <div className="max-w-[70ch] mx-auto space-y-5">
              {extracting ? (
                <div className="space-y-4 py-2">
                  <p className="inline-flex items-center gap-2 text-xs font-bold text-accent">
                    <FileText className="w-4 h-4 animate-pulse" />
                    جاري جلب النص الكامل للمقال من {article.source}...
                  </p>
                  <div className="space-y-2.5">
                    <div className="h-4 rounded skeleton-shimmer w-full" />
                    <div className="h-4 rounded skeleton-shimmer w-11/12" />
                    <div className="h-4 rounded skeleton-shimmer w-10/12" />
                  </div>
                  <div className="space-y-2.5 pt-2">
                    <div className="h-4 rounded skeleton-shimmer w-full" />
                    <div className="h-4 rounded skeleton-shimmer w-9/12" />
                    <div className="h-4 rounded skeleton-shimmer w-full" />
                  </div>
                </div>
              ) : paragraphs.length > 0 ? (
                <div className={`space-y-5 text-slate-800 dark:text-slate-100 font-normal ${activeScaleClass}`}>
                  {paragraphs.map((p, idx) => {
                    const inlineImg =
                      extracted?.images && extracted.images.length > 0 && idx > 0 && idx % 3 === 0
                        ? extracted.images[Math.floor(idx / 3) - 1]
                        : null;
                    return (
                      <React.Fragment key={idx}>
                        <p className={idx === 0 ? 'editorial-lead font-semibold text-navy dark:text-white' : ''}>{p}</p>
                        {inlineImg && (
                          <figure className="my-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                            <img
                              src={inlineImg}
                              alt={`صورة من داخل الخبر — ${article.source}`}
                              loading="lazy"
                              className="w-full max-h-[420px] object-cover"
                            />
                          </figure>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  جاري تحديث تفاصيل هذا الخبر من المصدر.
                </p>
              )}

              {/* Related full-text coverage inside the portal when an older item has short text */}
              {!extracting && !article.isCustom && !isFullArticleShown && fullTextAlternative.length > 0 && (
                <div className="mt-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-5 space-y-3 no-print">
                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    تغطيات مفصلة أخرى داخل الموقع لنفس الموضوع:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {fullTextAlternative.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => onSelectRelated(alt)}
                        className="text-right p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-600 cursor-pointer transition-colors space-y-1"
                      >
                        <p className="text-xs font-bold text-navy dark:text-white line-clamp-2">
                          {alt.title}
                        </p>
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {alt.source} · مقال كامل
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reader Quick Reactions + Previous/Next Article Navigation */}
            <section className="max-w-[70ch] mx-auto pt-4 space-y-5 no-print">
              <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-extrabold text-navy dark:text-slate-200">ما رأيك في هذا الخبر؟</span>
                <div className="flex items-center gap-2">
                  {([
                    { id: 'useful' as ReactionKind, label: 'مفيد', icon: ThumbsUp },
                    { id: 'important' as ReactionKind, label: 'خبر مهم', icon: Flame },
                    { id: 'inspiring' as ReactionKind, label: 'توضيح رائع', icon: Lightbulb },
                  ]).map((r) => {
                    const Icon = r.icon;
                    const active = reactionsMap[article.id] === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setReactionsMap((prev) => {
                            const next = { ...prev };
                            if (next[article.id] === r.id) delete next[article.id];
                            else next[article.id] = r.id;
                            try {
                              localStorage.setItem(REACTIONS_KEY, JSON.stringify(next));
                            } catch {
                              // Ignore storage error
                            }
                            return next;
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-accent text-white border-accent'
                            : 'bg-white dark:bg-slate-800 text-navy dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-accent'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(prevArticle || nextArticle) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {prevArticle ? (
                    <button
                      type="button"
                      onClick={() => onSelectRelated(prevArticle)}
                      className="text-right p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent cursor-pointer transition-colors group space-y-1"
                    >
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        <ChevronRight className="w-3.5 h-3.5 text-accent" />
                        الخبر السابق
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-navy dark:text-white group-hover:text-accent line-clamp-2 leading-snug">
                        {prevArticle.title}
                      </p>
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextArticle && (
                    <button
                      type="button"
                      onClick={() => onSelectRelated(nextArticle)}
                      className="text-left p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent cursor-pointer transition-colors group space-y-1"
                    >
                      <span className="inline-flex items-center justify-end gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 w-full">
                        الخبر التالي
                        <ChevronLeft className="w-3.5 h-3.5 text-accent" />
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-navy dark:text-white group-hover:text-accent line-clamp-2 leading-snug text-right">
                        {nextArticle.title}
                      </p>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Related Stories */}
            {!focusMode && relatedStories.length > 0 && (
              <section className="pt-7 border-t-2 border-navy dark:border-slate-700 space-y-4 no-print">
                <h3 className="font-display text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <span className="w-1.5 h-5 bg-accent rounded-sm inline-block" />
                  مقالات ذات صلة
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {relatedStories.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectRelated(rel)}
                      className="text-right rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-accent transition-colors cursor-pointer group flex flex-col bg-white dark:bg-slate-900"
                    >
                      <div className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <NewsImage
                          src={rel.image}
                          alt={rel.title}
                          category={rel.category}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                        <p className="text-xs font-bold text-navy dark:text-white group-hover:text-accent line-clamp-2 leading-snug">
                          {rel.title}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {rel.source} · {formatRelativeArabic(rel.pubDate)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Live Firestore Comments */}
            <section className="pt-7 border-t border-slate-200 dark:border-slate-800 space-y-4 no-print">
              <h3 className="font-display text-base font-extrabold text-navy dark:text-white inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-accent" />
                <span>التعليقات</span>
                <span className="text-xs font-bold text-slate-500 tabular-nums">({comments.length})</span>
              </h3>

              {user ? (
                <form onSubmit={handleAddComment} className="space-y-2">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={SCHEMA_LIMITS.commentMax}
                    rows={2}
                    placeholder="شارك رأيك أو استفسارك حول هذا الخبر..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-accent"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400 tabular-nums">
                      {commentText.length}/{SCHEMA_LIMITS.commentMax}
                    </span>
                    <button
                      type="submit"
                      disabled={submitting || commentText.trim().length < SCHEMA_LIMITS.commentMin}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-navy dark:bg-accent rounded-lg hover:bg-accent cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{submitting ? 'جاري النشر...' : 'نشر التعليق'}</span>
                    </button>
                  </div>
                  {commentFeedback && (
                    <p
                      className={`text-xs font-bold ${
                        commentFeedback.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-accent'
                      }`}
                    >
                      {commentFeedback.text}
                    </p>
                  )}
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 px-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    سجّل الدخول بالاسم ورقم الهاتف أو البريد أو Google لإضافة تعليق أو حفظ الخبر.
                  </p>
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="px-4 py-2 text-xs font-bold text-white bg-accent rounded-lg hover:bg-accent-dark cursor-pointer"
                  >
                    تسجيل الدخول
                  </button>
                </div>
              )}

              {loadingComments ? (
                <p className="text-sm text-slate-500 py-2">جاري تحميل التعليقات...</p>
              ) : comments.length === 0 ? (
                <p className="text-sm text-slate-500 py-2">لا توجد تعليقات حتى الآن. كن أول من يعلّق.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {comments.map((cmt) => {
                    const canDelete = user && (user.uid === cmt.authorId || isAdmin);
                    return (
                      <li key={cmt.id} className="py-3.5 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {cmt.authorPhoto ? (
                            <img
                              src={cmt.authorPhoto}
                              alt={cmt.authorName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                              {cmt.authorName.slice(0, 1)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-bold text-navy dark:text-white">{cmt.authorName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{formatTimestampArabic(cmt.createdAt)}</span>
                              {cmt.status === 'hidden' && (
                                <span className="text-accent font-semibold">· مخفي</span>
                              )}
                            </div>
                            <p className="text-sm text-slate-800 dark:text-slate-200 mt-1 break-words leading-relaxed">
                              {cmt.text}
                            </p>
                          </div>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingCommentId === cmt.id}
                            onClick={() => handleDeleteComment(cmt.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-slate-500 hover:text-accent hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0 disabled:opacity-50 transition-colors"
                            title="حذف التعليق"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              {deletingCommentId === cmt.id ? 'جاري...' : 'حذف'}
                            </span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}
