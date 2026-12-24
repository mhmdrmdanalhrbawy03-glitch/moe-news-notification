import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Clock,
  ExternalLink,
  MessageSquare,
  Send,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { estimateReadingMinutes, getCategoryColor } from '../../lib/categoryMeta';
import { formatRelativeArabic, formatTimestampArabic } from '../../lib/newsUtils';
import { adjustCommentCounter } from '../../services/analyticsService';
import {
  addArticleComment,
  deleteComment,
  fetchArticleComments,
} from '../../services/firestoreService';
import { CommentItem, NewsArticle, SCHEMA_LIMITS } from '../../types';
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

const FONT_SCALES = [
  { id: 'sm', label: 'A-', cls: 'text-[14.5px] leading-7' },
  { id: 'md', label: 'A', cls: 'text-[16px] leading-8' },
  { id: 'lg', label: 'A+', cls: 'text-[18.5px] leading-9' },
] as const;

export function ArticleReader({
  article,
  allArticles,
  isBookmarked,
  onToggleBookmark,
  onSelectRelated,
  onClose,
}: ArticleReaderProps) {
  const { user, isAdmin, signInWithGoogle } = useAuth();
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [commentFeedback, setCommentFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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

  useEffect(() => {
    if (!article) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [article, onClose]);

  const relatedStories = useMemo(() => {
    if (!article) return [];
    return allArticles
      .filter((a) => a.id !== article.id && a.category === article.category)
      .slice(0, 3);
  }, [article, allArticles]);

  if (!article) return null;

  const paragraphs = (article.body || article.excerpt || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const readMins = estimateReadingMinutes(article.body || article.excerpt || article.title);
  const activeScaleClass = FONT_SCALES.find((s) => s.id === fontScale)?.cls || FONT_SCALES[1].cls;

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    setCommentFeedback(null);
    try {
      await addArticleComment(article.id, commentText);
      void adjustCommentCounter(1);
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
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/65 backdrop-blur-[2px] p-2 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <article
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="font-bold" style={{ color: getCategoryColor(article.category) }}>
              {article.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>{article.source}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {readMins} د قراءة
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Font size control */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <Type className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
              {FONT_SCALES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setFontScale(sc.id)}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md cursor-pointer transition-colors ${
                    fontScale === sc.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:text-accent'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cover */}
        <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
          <NewsImage
            src={article.image}
            alt={article.title}
            category={article.category}
            className="w-full h-full object-cover"
          />
          {article.isBreaking && (
            <span className="absolute top-4 right-4 px-3 py-1 rounded-md bg-accent text-white text-xs font-extrabold shadow">
              خبر عاجل
            </span>
          )}
        </div>

        {/* Body */}
        <div className="px-5 sm:px-8 py-6 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              نُشر {formatRelativeArabic(article.pubDate)}
            </p>
            <h2 className="font-display text-xl sm:text-3xl font-extrabold leading-snug text-slate-900 dark:text-white">
              {article.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleBookmark(article)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                  isBookmarked
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-accent hover:text-accent'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                <span>{isBookmarked ? 'محفوظ في حسابك' : 'حفظ الخبر'}</span>
              </button>

              {article.link && (
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-accent text-white hover:bg-accent-dark transition-colors"
                >
                  <span>المصدر الأصلي</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <ShareButtons
              title={article.title}
              url={article.link}
              articleId={article.id}
              category={article.category}
            />
          </div>

          <div className={`space-y-4 text-slate-800 dark:text-slate-200 max-w-prose ${activeScaleClass}`}>
            {paragraphs.length > 0 ? (
              paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
            ) : (
              <p className="text-slate-500 dark:text-slate-400">
                يمكنك متابعة كامل تفاصيل الخبر عبر رابط المصدر الأصلي أعلاه.
              </p>
            )}
          </div>

          {/* Related Stories */}
          {relatedStories.length > 0 && (
            <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                أخبار ذات صلة في {article.category}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {relatedStories.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelated(rel)}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-accent transition-colors cursor-pointer space-y-1.5"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                      {rel.title}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {formatRelativeArabic(rel.pubDate)}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Live Firestore Comments */}
          <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-accent" />
              <span>التعليقات</span>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">({comments.length})</span>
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
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-accent rounded-xl hover:bg-accent cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? 'جاري النشر...' : 'نشر التعليق'}</span>
                  </button>
                </div>
                {commentFeedback && (
                  <p className={`text-xs font-bold ${commentFeedback.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-accent'}`}>
                    {commentFeedback.text}
                  </p>
                )}
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  سجّل الدخول بحساب Google لإضافة تعليق أو حفظ الخبر.
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-4 py-2 text-xs font-bold text-white bg-accent rounded-xl hover:bg-accent-dark cursor-pointer"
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
                    <li key={cmt.id} className="py-3 flex items-start justify-between gap-3">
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
                            <span className="font-bold text-slate-900 dark:text-white">{cmt.authorName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatTimestampArabic(cmt.createdAt)}</span>
                            {cmt.status === 'hidden' && (
                              <span className="text-accent font-semibold">· مخفي</span>
                            )}
                          </div>
                          <p className="text-sm text-slate-800 dark:text-slate-200 mt-1 break-words">{cmt.text}</p>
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
                          <span className="hidden sm:inline">{deletingCommentId === cmt.id ? 'جاري الحذف...' : 'حذف'}</span>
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
  );
}
