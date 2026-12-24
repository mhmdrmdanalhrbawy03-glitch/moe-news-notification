import React, { useEffect, useState } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  FilePlus2,
  Pin,
  PinOff,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatTimestampArabic } from '../lib/newsUtils';
import {
  addAdminMember,
  deleteComment,
  deleteCustomArticle,
  deleteNotification,
  fetchAdmins,
  fetchAllCommentsForAdmin,
  fetchAllCustomArticlesForAdmin,
  pushNotification,
  removeAdminMember,
  saveCustomArticle,
  savePortalSettings,
  setCommentStatus,
} from '../services/firestoreService';
import {
  AdminMember,
  CommentItem,
  NEWS_CATEGORIES,
  NewsArticle,
  NotificationItem,
  NotificationType,
  PortalSettings,
  SCHEMA_LIMITS,
} from '../types';

type AdminTab = 'settings' | 'notifications' | 'curate' | 'publish' | 'moderation';

interface AdminDashboardProps {
  open: boolean;
  initialTab?: AdminTab;
  feedArticles: NewsArticle[];
  settings: PortalSettings;
  notifications: NotificationItem[];
  onClose: () => void;
  onDataChanged: () => void;
}

export function AdminDashboard({
  open,
  initialTab = 'settings',
  feedArticles,
  settings,
  notifications,
  onClose,
  onDataChanged,
}: AdminDashboardProps) {
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Settings form
  const [breakingText, setBreakingText] = useState('');
  const [portalTitle, setPortalTitle] = useState('');
  const [credit, setCredit] = useState('');
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [curateSearch, setCurateSearch] = useState('');

  // Push Notification form
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('breaking');
  const [notifLink, setNotifLink] = useState('');

  // Custom articles
  const [customArticles, setCustomArticles] = useState<NewsArticle[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [artTitle, setArtTitle] = useState('');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artBody, setArtBody] = useState('');
  const [artSource, setArtSource] = useState('بيان رسمي');
  const [artCategory, setArtCategory] = useState<string>('قرارات وبيانات');
  const [artLink, setArtLink] = useState('');
  const [artImage, setArtImage] = useState('');
  const [artStatus, setArtStatus] = useState<'published' | 'draft'>('published');
  const [artBreaking, setArtBreaking] = useState(false);
  const [artPinned, setArtPinned] = useState(false);

  // Moderation & Admins
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  useEffect(() => {
    if (!open || !isAdmin) return;
    setTab(initialTab);
    setBreakingText(settings.breaking.join('\n'));
    setPortalTitle(settings.portalTitle);
    setCredit(settings.credit);
    setPinnedIds(settings.pinnedIds);
    setHiddenIds(settings.hiddenIds);
    setStatusMsg(null);
  }, [open, isAdmin, settings, initialTab]);

  useEffect(() => {
    if (!open || !isAdmin) return;
    if (tab === 'publish') {
      fetchAllCustomArticlesForAdmin().then(setCustomArticles).catch(() => {});
    } else if (tab === 'moderation') {
      fetchAllCommentsForAdmin().then(setComments).catch(() => {});
      fetchAdmins().then(setAdmins).catch(() => {});
    }
  }, [open, isAdmin, tab]);

  if (!open || !isAdmin) return null;

  const notify = (kind: 'ok' | 'err', text: string) => setStatusMsg({ kind, text });

  const handleSaveSettings = async (nextPinned = pinnedIds, nextHidden = hiddenIds) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const breaking = breakingText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, SCHEMA_LIMITS.breakingMaxItems);
      await savePortalSettings({
        breaking,
        pinnedIds: nextPinned,
        hiddenIds: nextHidden,
        portalTitle,
        credit,
      });
      notify('ok', 'تم حفظ الإعدادات وتحديث الموقع فوراً لكل الزوار.');
      onDataChanged();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setBusy(false);
    }
  };

  const handlePushNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      await pushNotification({
        title: notifTitle,
        body: notifBody,
        type: notifType,
        link: notifLink,
      });
      setNotifTitle('');
      setNotifBody('');
      setNotifLink('');
      notify('ok', 'تم إرسال الإشعار الفوري لكل الزوار.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر إرسال الإشعار.');
    } finally {
      setBusy(false);
    }
  };

  const togglePin = (id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [id, ...prev].slice(0, SCHEMA_LIMITS.pinnedMaxItems),
    );
  };

  const toggleHide = (id: string) => {
    setHiddenIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [id, ...prev].slice(0, SCHEMA_LIMITS.hiddenMaxItems),
    );
  };

  const resetArticleForm = () => {
    setEditingId(null);
    setArtTitle('');
    setArtExcerpt('');
    setArtBody('');
    setArtSource('بيان رسمي');
    setArtCategory('قرارات وبيانات');
    setArtLink('');
    setArtImage('');
    setArtStatus('published');
    setArtBreaking(false);
    setArtPinned(false);
  };

  const startEditArticle = (art: NewsArticle) => {
    setEditingId(art.id);
    setArtTitle(art.title);
    setArtExcerpt(art.excerpt);
    setArtBody(art.body || '');
    setArtSource(art.source);
    setArtCategory(art.category);
    setArtLink(art.link);
    setArtImage(art.image);
    setArtStatus(art.status === 'draft' ? 'draft' : 'published');
    setArtBreaking(Boolean(art.isBreaking));
    setArtPinned(Boolean(art.isPinned));
  };

  const handlePublishArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      await saveCustomArticle({
        id: editingId || undefined,
        title: artTitle,
        excerpt: artExcerpt,
        body: artBody,
        source: artSource,
        category: artCategory,
        link: artLink,
        image: artImage,
        status: artStatus,
        isBreaking: artBreaking,
        isPinned: artPinned,
      });
      notify('ok', editingId ? 'تم تحديث المقال بنجاح.' : 'تم حفظ المقال في قاعدة البيانات.');
      resetArticleForm();
      const updated = await fetchAllCustomArticlesForAdmin();
      setCustomArticles(updated);
      onDataChanged();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر حفظ المقال.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    setBusy(true);
    try {
      await deleteCustomArticle(id);
      setCustomArticles((prev) => prev.filter((a) => a.id !== id));
      notify('ok', 'تم حذف المقال.');
      onDataChanged();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر حذف المقال.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleComment = async (cmt: CommentItem) => {
    const next = cmt.status === 'visible' ? 'hidden' : 'visible';
    try {
      await setCommentStatus(cmt.id, next);
      setComments((prev) => prev.map((c) => (c.id === cmt.id ? { ...c, status: next } : c)));
    } catch {
      notify('err', 'تعذر تحديث حالة التعليق.');
    }
  };

  const handleDeleteComment = async (id: string) => {
    try {
      await deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
      notify('err', 'تعذر حذف التعليق.');
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      await addAdminMember({
        uid: newAdminUid,
        email: newAdminEmail,
        displayName: newAdminName,
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      const list = await fetchAdmins();
      setAdmins(list);
      notify('ok', 'تمت إضافة المشرف الجديد.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر إضافة المشرف.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    try {
      await removeAdminMember(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      notify('ok', 'تم إزالة صلاحيات المشرف.');
    } catch {
      notify('err', 'تعذر إزالة المشرف.');
    }
  };

  const filteredFeed = feedArticles.filter((a) => {
    const q = curateSearch.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.source.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                لوحة التحكم والإدارة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                إدارة الموقع، شريط عاجل، الإشعارات، المقالات الخاصة، والمشرفين
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-4 sm:px-6 pt-2 border-b border-slate-200 dark:border-slate-800">
          {[
            { id: 'settings' as AdminTab, label: 'عاجل والهوية', icon: Settings },
            { id: 'notifications' as AdminTab, label: 'إرسال إشعار', icon: Bell },
            { id: 'curate' as AdminTab, label: 'تثبيت وإخفاء', icon: Pin },
            { id: 'publish' as AdminTab, label: 'إدارة المقالات', icon: FilePlus2 },
            { id: 'moderation' as AdminTab, label: 'التعليقات والمشرفون', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-accent text-accent'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {statusMsg && (
            <div
              className={`px-4 py-3 rounded-xl text-sm font-bold border ${
                statusMsg.kind === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                  : 'bg-red-50 dark:bg-red-950/40 text-accent border-red-200 dark:border-red-800'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Tab: Settings */}
          {tab === 'settings' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    اسم الموقع
                  </label>
                  <input
                    type="text"
                    value={portalTitle}
                    onChange={(e) => setPortalTitle(e.target.value)}
                    maxLength={SCHEMA_LIMITS.portalTitleMax}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    اسم القائم على الموقع
                  </label>
                  <input
                    type="text"
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    maxLength={SCHEMA_LIMITS.creditMax}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  عناوين شريط عاجل — بحد أقصى {SCHEMA_LIMITS.breakingMaxItems} عناوين (عنوان في كل سطر)
                </label>
                <textarea
                  value={breakingText}
                  onChange={(e) => setBreakingText(e.target.value)}
                  rows={4}
                  placeholder="مثال: وزارة التعليم تعتمد جدول امتحانات نصف العام..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <p className="text-xs font-semibold text-slate-500 tabular-nums">
                  مثبّت: {pinnedIds.length} · مخفي: {hiddenIds.length}
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveSettings()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-accent rounded-xl hover:bg-accent-dark transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{busy ? 'جاري الحفظ...' : 'حفظ ونشر فوراً'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Tab: Notifications */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              <form
                onSubmit={handlePushNotification}
                className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-5"
              >
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  إرسال إشعار فوري لجميع زوار الموقع
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    maxLength={SCHEMA_LIMITS.notifTitleMax}
                    placeholder="عنوان الإشعار..."
                    className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <select
                    value={notifType}
                    onChange={(e) => setNotifType(e.target.value as NotificationType)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  >
                    <option value="breaking">عاجل</option>
                    <option value="article">خبر جديد</option>
                    <option value="announcement">تنويه هام</option>
                  </select>
                </div>

                <textarea
                  value={notifBody}
                  onChange={(e) => setNotifBody(e.target.value)}
                  maxLength={SCHEMA_LIMITS.notifBodyMax}
                  rows={2}
                  placeholder="تفاصيل قصيرة تظهر داخل قائمة الإشعارات..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="url"
                    value={notifLink}
                    onChange={(e) => setNotifLink(e.target.value)}
                    placeholder="رابط اختياري عند الضغط (https://...)"
                    dir="ltr"
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white text-xs sm:text-sm font-bold hover:bg-accent-dark transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{busy ? 'جاري الإرسال...' : 'إرسال الإشعار'}</span>
                  </button>
                </div>
              </form>

              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  سجل الإشعارات المرسلة ({notifications.length})
                </h4>
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-500">لم يتم إرسال أي إشعارات بعد.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {notifications.map((n) => (
                      <li key={n.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{n.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {n.type === 'breaking' ? 'عاجل' : n.type === 'article' ? 'خبر جديد' : 'تنويه'} ·{' '}
                            {formatTimestampArabic(n.createdAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteNotification(n.id)}
                          className="p-1.5 text-slate-400 hover:text-accent cursor-pointer shrink-0"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Tab: Curate */}
          {tab === 'curate' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={curateSearch}
                  onChange={(e) => setCurateSearch(e.target.value)}
                  placeholder="ابحث في الأخبار لتثبيت أو إخفاء خبر..."
                  className="flex-1 min-w-[220px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveSettings(pinnedIds, hiddenIds)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-accent rounded-xl hover:bg-accent-dark cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات</span>
                </button>
              </div>

              <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {filteredFeed.slice(0, 45).map((art) => {
                  const isPinned = pinnedIds.includes(art.id);
                  const isHidden = hiddenIds.includes(art.id);
                  return (
                    <li
                      key={art.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 ${
                        isHidden ? 'bg-slate-50 dark:bg-slate-800/50 opacity-70' : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{art.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {art.source} · {art.category}
                          {isPinned && ' · مثبّت'}
                          {isHidden && ' · مخفي'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => togglePin(art.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                            isPinned
                              ? 'bg-accent text-white border-accent'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-accent'
                          }`}
                        >
                          {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          <span>{isPinned ? 'إلغاء' : 'تثبيت'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleHide(art.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                            isHidden
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                              : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900'
                          }`}
                        >
                          {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{isHidden ? 'إظهار' : 'إخفاء'}</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Tab: Publish / Edit */}
          {tab === 'publish' && (
            <div className="space-y-6">
              <form
                onSubmit={handlePublishArticle}
                className="space-y-4 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 bg-slate-50 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editingId ? 'تعديل مقال منشور' : 'إضافة أو تعديل مقال في قاعدة البيانات'}
                  </h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetArticleForm}
                      className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      إلغاء التعديل
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  value={artTitle}
                  onChange={(e) => setArtTitle(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleTitleMax}
                  placeholder="عنوان الخبر"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={artCategory}
                    onChange={(e) => setArtCategory(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  >
                    {NEWS_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={artSource}
                    onChange={(e) => setArtSource(e.target.value)}
                    maxLength={SCHEMA_LIMITS.articleSourceMax}
                    placeholder="المصدر"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <select
                    value={artStatus}
                    onChange={(e) => setArtStatus(e.target.value as 'published' | 'draft')}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  >
                    <option value="published">منشور للزوار</option>
                    <option value="draft">مسودة (للمشرف فقط)</option>
                  </select>
                </div>

                <textarea
                  value={artExcerpt}
                  onChange={(e) => setArtExcerpt(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleExcerptMax}
                  rows={2}
                  placeholder="ملخص قصير..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <textarea
                  value={artBody}
                  onChange={(e) => setArtBody(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleBodyMax}
                  rows={4}
                  placeholder="نص الخبر الكامل..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm leading-relaxed text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={artImage}
                    onChange={(e) => setArtImage(e.target.value)}
                    placeholder="رابط صورة اختياري (https://...)"
                    dir="ltr"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <input
                    type="url"
                    value={artLink}
                    onChange={(e) => setArtLink(e.target.value)}
                    placeholder="رابط مصدر خارجي اختياري (https://...)"
                    dir="ltr"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex items-center gap-5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={artPinned}
                        onChange={(e) => setArtPinned(e.target.checked)}
                        className="accent-accent"
                      />
                      تثبيت في السلايدر
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={artBreaking}
                        onChange={(e) => setArtBreaking(e.target.checked)}
                        className="accent-accent"
                      />
                      خبر عاجل
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-accent rounded-xl hover:bg-accent-dark transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {busy ? 'جاري الحفظ...' : editingId ? 'تحديث المقال' : 'حفظ المقال'}
                  </button>
                </div>
              </form>

              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  المقالات الخاصة ({customArticles.length})
                </h4>
                {customArticles.length === 0 ? (
                  <p className="text-sm text-slate-500">لم تقم بنشر مقالات خاصة بعد.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {customArticles.map((art) => (
                      <li key={art.id} className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{art.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {art.category} · {art.status === 'draft' ? 'مسودة' : 'منشور'}
                            {art.isPinned && ' · مثبّت'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditArticle(art)}
                            className="px-3 py-1.5 text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteArticle(art.id)}
                            className="p-1.5 text-slate-400 hover:text-accent cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Tab: Moderation */}
          {tab === 'moderation' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  إدارة التعليقات ({comments.length})
                </h3>
                {comments.length === 0 ? (
                  <p className="text-sm text-slate-500">لا توجد تعليقات للمراجعة.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {comments.map((cmt) => (
                      <li key={cmt.id} className="flex items-start justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-bold text-slate-900 dark:text-white">{cmt.authorName}</span> ·{' '}
                            {formatTimestampArabic(cmt.createdAt)} ·{' '}
                            <span className={cmt.status === 'hidden' ? 'text-accent font-semibold' : ''}>
                              {cmt.status === 'hidden' ? 'مخفي' : 'ظاهر'}
                            </span>
                          </p>
                          <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">{cmt.text}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleComment(cmt)}
                            className="px-3 py-1.5 text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {cmt.status === 'visible' ? 'إخفاء' : 'إظهار'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(cmt.id)}
                            className="p-1.5 text-slate-400 hover:text-accent cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">صلاحيات المشرفين الإضافيين</h3>
                <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase UID"
                    dir="ltr"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="البريد الإلكتروني"
                    dir="ltr"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="الاسم"
                      className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-accent rounded-xl hover:bg-accent cursor-pointer shrink-0"
                    >
                      إضافة
                    </button>
                  </div>
                </form>

                {admins.length > 0 && (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {admins.map((adm) => (
                      <li key={adm.uid} className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-slate-900 text-sm">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-white">{adm.displayName}</span>
                          <span className="text-xs text-slate-500 mr-2" dir="ltr">{adm.email}</span>
                        </div>
                        {user?.uid !== adm.uid && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(adm.uid)}
                            className="text-xs font-bold text-accent hover:underline cursor-pointer"
                          >
                            إزالة
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
