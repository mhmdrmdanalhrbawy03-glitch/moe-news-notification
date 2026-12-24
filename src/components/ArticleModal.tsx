import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatRelativeArabic, formatTimestampArabic } from '../lib/newsUtils';
import {
  addArticleComment,
  deleteComment,
  fetchArticleComments,
} from '../services/firestoreService';
import { CommentItem, NewsArticle, SCHEMA_LIMITS } from '../types';
import { NewsImage } from './NewsImage';
import { ShareButtons } from './ShareButtons';

interface ArticleModalProps {
  article: NewsArticle | null;
  isBookmarked: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  onClose: () => void;
}

export function ArticleModal({
  article,
  isBookmarked,
  onToggleBookmark,
  onClose,
}: ArticleModalProps) {
  const { user, isAdmin, signInWithGoogle } = useAuth();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  useEffect(() => {
    if (!article) return;
    let active = true;
    setLoadingComments(true);
    setCommentError(null);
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

  if (!article) return null;

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    setCommentError(null);
    try {
      await addArticleComment(article.id, commentText);
      setCommentText('');
      const refreshed = await fetchArticleComments(article.id, isAdmin);
      setComments(refreshed);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'تعذر نشر التعليق.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch {
      setCommentError('تعذر حذف التعليق.');
    }
  };

  const paragraphs = (article.body || article.excerpt || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <article
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="text-accent font-bold">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>{article.source}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelativeArabic(article.pubDate)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cover image */}
        <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
          <NewsImage
            src={article.image}
            alt={article.title}
            category={article.category}
            className="w-full h-full object-cover"
          />
          {article.isBreaking && (
            <span className="absolute top-4 right-4 px-3 py-1 rounded-md bg-accent text-white text-xs font-bold shadow">
              خبر عاجل
            </span>
          )}
        </div>

        {/* Content */}
        <div className="px-5 sm:px-8 py-6 space-y-6">
          <h2 className="font-display text-xl sm:text-3xl font-extrabold leading-snug text-slate-900 dark:text-white">
            {article.title}
          </h2>

          {/* Actions & Share */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleBookmark(article)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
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

            <ShareButtons title={article.title} url={article.link} />
          </div>

          <div className="space-y-4 text-[15.5px] leading-8 text-slate-800 dark:text-slate-200 max-w-prose">
            {paragraphs.length > 0 ? (
              paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
            ) : (
              <p className="text-slate-500 dark:text-slate-400">
                يمكنك متابعة كامل تفاصيل الخبر من خلال الرابط الأصلي أعلاه.
              </p>
            )}
          </div>

          {/* Reader Comments */}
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
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-accent rounded-xl hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? 'جاري النشر...' : 'نشر التعليق'}</span>
                  </button>
                </div>
                {commentError && <p className="text-xs font-semibold text-accent">{commentError}</p>}
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  سجّل الدخول بحساب Google لإضافة تعليق أو حفظ الخبر.
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-4 py-2 text-xs font-bold text-white bg-accent rounded-xl hover:bg-accent-dark transition-colors cursor-pointer"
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
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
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
                          onClick={() => handleDeleteComment(cmt.id)}
                          className="p-1.5 text-slate-400 hover:text-accent cursor-pointer shrink-0"
                          title="حذف التعليق"
                        >
                          <Trash2 className="w-4 h-4" />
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
