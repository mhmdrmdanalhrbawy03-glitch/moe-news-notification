import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bookmark,
  Download,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Pin,
  PinOff,
  RefreshCw,
  Save,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { getCategoryColor } from '../../lib/categoryMeta';
import { FALLBACK_IMAGES, formatTimestampArabic } from '../../lib/newsUtils';
import {
  adjustCommentCounter,
  AnalyticsSummary,
  ArticleStats,
  DailyAnalytics,
  fetchAnalyticsDashboardData,
  fetchInteractionsForAdmin,
  fetchUsersDirectoryForAdmin,
  InteractionLogRow,
  RegisteredUserRow,
} from '../../services/analyticsService';
import {
  addAdminMember,
  deleteComment,
  deleteContactMessage,
  deleteCustomArticle,
  deleteNotification,
  fetchAdmins,
  fetchAllCommentsForAdmin,
  fetchAllCustomArticlesForAdmin,
  fetchContactMessagesForAdmin,
  pushNotification,
  removeAdminMember,
  saveCustomArticle,
  savePortalSettings,
  setCommentStatus,
  updateAdminMemberRole,
  updateContactMessageStatus,
} from '../../services/firestoreService';
import {
  AdminMember,
  CommentItem,
  ContactMessage,
  ContactMessageStatus,
  NEWS_CATEGORIES,
  NewsArticle,
  NotificationItem,
  NotificationType,
  PortalSettings,
  ROLE_META,
  SCHEMA_LIMITS,
  StaffRole,
} from '../../types';
import { NewsImage } from '../NewsImage';
import { AdminAudiencePanel } from './AdminAudiencePanel';

export type AdminSection =
  | 'overview'
  | 'messages'
  | 'audience'
  | 'publish'
  | 'notifications'
  | 'curate'
  | 'settings'
  | 'community';

interface AdminWorkspaceProps {
  initialSection?: AdminSection;
  feedArticles: NewsArticle[];
  settings: PortalSettings;
  notifications: NotificationItem[];
  onDataChanged: () => void;
  onNotifyToast: (msg: string) => void;
}

const PRESET_COVERS = [
  { label: 'مبنى الوزارة', url: FALLBACK_IMAGES.ministry },
  { label: 'لجان الامتحانات', url: FALLBACK_IMAGES.exams },
  { label: 'مدارس STEM', url: FALLBACK_IMAGES.stem },
];

export function AdminWorkspace({
  initialSection = 'overview',
  feedArticles,
  settings,
  notifications,
  onDataChanged,
  onNotifyToast,
}: AdminWorkspaceProps) {
  const { user, isAdmin, userRole, signInWithGoogle } = useAuth();
  const isFullAdmin = userRole === 'owner' || userRole === 'admin';
  const canEditNews = isFullAdmin || userRole === 'editor';
  const canModerate = isFullAdmin || userRole === 'moderator';

  const defaultSectionForRole: AdminSection = isFullAdmin
    ? initialSection
    : userRole === 'editor'
    ? 'publish'
    : 'messages';

  const [section, setSection] = useState<AdminSection>(defaultSectionForRole);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Settings & curation
  const [breakingText, setBreakingText] = useState(settings.breaking.join('\n'));
  const [portalTitle, setPortalTitle] = useState(settings.portalTitle);
  const [credit, setCredit] = useState(settings.credit);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone || '');
  const [contactEmail, setContactEmail] = useState(settings.contactEmail || '');
  const [developerName, setDeveloperName] = useState(settings.developerName || settings.credit || '');
  const [developerBio, setDeveloperBio] = useState(settings.developerBio || '');
  const [pinnedIds, setPinnedIds] = useState<string[]>(settings.pinnedIds);
  const [hiddenIds, setHiddenIds] = useState<string[]>(settings.hiddenIds);
  const [curateQuery, setCurateQuery] = useState('');

  // Contact messages inbox
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageFilter, setMessageFilter] = useState<'all' | ContactMessageStatus>('all');
  const [busyMessageId, setBusyMessageId] = useState<string | null>(null);

  // Custom articles & composer
  const [customArticles, setCustomArticles] = useState<NewsArticle[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('قرارات وبيانات');
  const [source, setSource] = useState('بيان خاص — أخبار التعليم');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState<string>(FALLBACK_IMAGES.ministry);
  const [link, setLink] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [isPinned, setIsPinned] = useState(true);
  const [isBreaking, setIsBreaking] = useState(false);
  const [sendAlert, setSendAlert] = useState(true);

  // Notifications composer
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('breaking');
  const [notifLink, setNotifLink] = useState('');

  // Community & admins
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<StaffRole>('admin');

  // Real Firestore analytics state
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsSummary, setAnalyticsSummary] = useState<AnalyticsSummary>({
    totalVisits: 0,
    totalArticleViews: 0,
    totalShares: 0,
    totalBookmarks: 0,
    totalComments: 0,
  });
  const [dailyAnalytics, setDailyAnalytics] = useState<DailyAnalytics[]>([]);
  const [topArticles, setTopArticles] = useState<ArticleStats[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserRow[]>([]);
  const [interactions, setInteractions] = useState<InteractionLogRow[]>([]);
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const data = await fetchAnalyticsDashboardData();
      setAnalyticsSummary(data.summary);
      setDailyAnalytics(data.daily);
      setTopArticles(data.topArticles);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const loadAudience = useCallback(async () => {
    setAudienceLoading(true);
    try {
      const [uList, evList] = await Promise.all([
        fetchUsersDirectoryForAdmin().catch(() => []),
        fetchInteractionsForAdmin().catch(() => []),
      ]);
      setRegisteredUsers(uList);
      setInteractions(evList);
    } finally {
      setAudienceLoading(false);
    }
  }, []);

  const loadContactMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const list = await fetchContactMessagesForAdmin();
      setContactMessages(list);
    } catch {
      // Ignore if rules not deployed yet
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    setSection(
      isFullAdmin ? initialSection : userRole === 'editor' ? 'publish' : 'messages',
    );
  }, [initialSection, isFullAdmin, userRole]);

  useEffect(() => {
    setBreakingText(settings.breaking.join('\n'));
    setPortalTitle(settings.portalTitle);
    setCredit(settings.credit);
    setContactPhone(settings.contactPhone || '');
    setContactEmail(settings.contactEmail || '');
    setDeveloperName(settings.developerName || settings.credit || '');
    setDeveloperBio(settings.developerBio || '');
    setPinnedIds(settings.pinnedIds);
    setHiddenIds(settings.hiddenIds);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    if (canEditNews) {
      fetchAllCustomArticlesForAdmin().then(setCustomArticles).catch(() => {});
    }
    if (canModerate) {
      fetchAllCommentsForAdmin().then(setComments).catch(() => {});
      void loadContactMessages();
    }
    if (isFullAdmin) {
      fetchAdmins().then(setAdmins).catch(() => {});
      void loadAnalytics();
      void loadAudience();
    }
  }, [isAdmin, canEditNews, canModerate, isFullAdmin, loadAnalytics, loadAudience, loadContactMessages]);

  const categoryChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of feedArticles) {
      counts.set(a.category, (counts.get(a.category) || 0) + 1);
    }
    return NEWS_CATEGORIES.map((name) => ({
      name: name.length > 14 ? `${name.slice(0, 12)}…` : name,
      fullName: name,
      count: counts.get(name) || 0,
      fill: getCategoryColor(name),
    })).filter((d) => d.count > 0);
  }, [feedArticles]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-14 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/50 text-accent flex items-center justify-center mx-auto">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          منطقة خاصة بالمالك والمشرفين
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          سجّل الدخول بحساب المالك الموثّق للوصول إلى لوحة التحكم الكاملة ونشر الأخبار وإرسال الإشعارات.
        </p>
        {!user && (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-6 py-2.5 rounded-xl bg-accent text-white text-sm font-bold cursor-pointer"
          >
            تسجيل الدخول بحساب Google
          </button>
        )}
      </div>
    );
  }

  const showMsg = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    onNotifyToast(text);
  };

  const resetComposer = () => {
    setEditingId(null);
    setTitle('');
    setCategory('قرارات وبيانات');
    setSource('بيان خاص — أخبار التعليم');
    setExcerpt('');
    setBody('');
    setImage(FALLBACK_IMAGES.ministry);
    setLink('');
    setStatus('published');
    setIsPinned(true);
    setIsBreaking(false);
    setSendAlert(true);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const id = await saveCustomArticle({
        id: editingId || undefined,
        title,
        excerpt: excerpt.trim() || body.trim().slice(0, 180),
        body,
        source,
        category,
        link,
        image,
        status,
        isBreaking,
        isPinned,
      });

      if (isBreaking && status === 'published') {
        const nextBreaking = [title.trim(), ...settings.breaking.filter((b) => b !== title.trim())].slice(
          0,
          SCHEMA_LIMITS.breakingMaxItems,
        );
        await savePortalSettings({
          breaking: nextBreaking,
          pinnedIds: isPinned
            ? [id, ...settings.pinnedIds].slice(0, SCHEMA_LIMITS.pinnedMaxItems)
            : settings.pinnedIds,
          hiddenIds: settings.hiddenIds,
          portalTitle: settings.portalTitle,
          credit: settings.credit,
          contactPhone: settings.contactPhone || '',
          contactEmail: settings.contactEmail || '',
          developerName: settings.developerName || settings.credit,
          developerBio: settings.developerBio || '',
        });
      }

      if (sendAlert && status === 'published' && !editingId) {
        await pushNotification({
          title: title.trim(),
          body: (excerpt.trim() || body.trim() || 'انقر لقراءة التفاصيل الكاملة').slice(0, 260),
          type: isBreaking ? 'breaking' : 'article',
          articleId: id,
          link: link.trim(),
        });
      }

      showMsg(true, editingId ? 'تم تحديث الخبر بنجاح.' : 'تم نشر الخبر في الموقع بنجاح.');
      resetComposer();
      const updated = await fetchAllCustomArticlesForAdmin();
      setCustomArticles(updated);
      onDataChanged();
    } catch (err) {
      showMsg(false, err instanceof Error ? err.message : 'تعذر حفظ الخبر.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (nextPinned = pinnedIds, nextHidden = hiddenIds) => {
    setBusy(true);
    setFeedback(null);
    try {
      await savePortalSettings({
        breaking: breakingText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.breakingMaxItems),
        pinnedIds: nextPinned,
        hiddenIds: nextHidden,
        portalTitle,
        credit,
        contactPhone,
        contactEmail,
        developerName,
        developerBio,
      });
      showMsg(true, 'تم حفظ الإعدادات وتحديث بيانات التواصل والموقع لكل الزوار.');
      onDataChanged();
    } catch (err) {
      showMsg(false, err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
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
      showMsg(true, 'تم إرسال الإشعار الفوري لجميع الزوار.');
    } catch (err) {
      showMsg(false, err instanceof Error ? err.message : 'تعذر إرسال الإشعار.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdminMember = async (input: {
    uid: string;
    email: string;
    displayName: string;
    role: StaffRole;
  }): Promise<boolean> => {
    setBusy(true);
    try {
      await addAdminMember(input);
      setAdmins(await fetchAdmins());
      showMsg(true, `تم تعيين «${input.displayName}» بدور ${ROLE_META[input.role].label}.`);
      return true;
    } catch (err) {
      showMsg(false, err instanceof Error ? err.message : 'تعذر إضافة المشرف.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await handleAddAdminMember({
      uid: newAdminUid,
      email: newAdminEmail,
      displayName: newAdminName,
      role: newAdminRole,
    });
    if (ok) {
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      setNewAdminRole('admin');
    }
  };

  const handleChangeUserRole = async (
    target: { uid: string; email: string; displayName: string },
    nextRole: 'reader' | StaffRole,
  ) => {
    try {
      if (nextRole === 'reader') {
        await removeAdminMember(target.uid);
        setAdmins((prev) => prev.filter((a) => a.uid !== target.uid));
        showMsg(true, `تم تحويل «${target.displayName}» إلى قارئ عادي وإزالة صلاحيات الإدارة.`);
        return;
      }

      const existing = admins.find((a) => a.uid === target.uid);
      if (existing) {
        await updateAdminMemberRole(target.uid, nextRole, target.displayName);
        setAdmins((prev) =>
          prev.map((a) => (a.uid === target.uid ? { ...a, role: nextRole } : a)),
        );
      } else {
        await addAdminMember({
          uid: target.uid,
          email: target.email,
          displayName: target.displayName,
          role: nextRole,
        });
        setAdmins(await fetchAdmins());
      }
      showMsg(true, `تم تحديث دور «${target.displayName}» إلى ${ROLE_META[nextRole].label}.`);
    } catch (err) {
      showMsg(false, err instanceof Error ? err.message : 'تعذر تحديث صلاحية المستخدم.');
    }
  };

  const handleExportMessagesCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['الاسم', 'الحالة', 'الموضوع', 'الهاتف', 'البريد', 'الرسالة', 'التاريخ'];
    const rows = contactMessages.map((m) => [
      m.name,
      m.status === 'new' ? 'جديدة' : m.status === 'replied' ? 'تم الرد' : 'مقروءة',
      m.subject,
      m.phone,
      m.email,
      m.message,
      formatTimestampArabic(m.createdAt),
    ]);
    const csv = [header.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contact-messages-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const unreadMessagesCount = contactMessages.filter((m) => m.status === 'new').length;
  const filteredMessages = contactMessages.filter((m) =>
    messageFilter === 'all' ? true : m.status === messageFilter,
  );

  const allNavItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ElementType;
    badge?: number;
    show: boolean;
  }> = [
    { id: 'overview', label: 'الإحصائيات والنظرة العامة', icon: LayoutDashboard, show: isFullAdmin },
    { id: 'messages', label: 'رسائل تواصل معنا', icon: Mail, badge: unreadMessagesCount, show: canModerate },
    { id: 'audience', label: 'المستخدمون والأدوار', icon: Users, show: isFullAdmin },
    { id: 'publish', label: 'نشر ومشاركة خبر', icon: Send, show: canEditNews },
    { id: 'notifications', label: 'إدارة الإشعارات', icon: Bell, show: canEditNews },
    { id: 'curate', label: 'تثبيت وإخفاء الأخبار', icon: Pin, show: isFullAdmin },
    { id: 'settings', label: 'الهوية ورقم التواصل', icon: Settings, show: isFullAdmin },
    { id: 'community', label: 'التعليقات والمشرفون', icon: MessageSquare, show: canModerate },
  ];
  const navItems = allNavItems.filter((item) => item.show);

  const curatedList = feedArticles.filter((a) => {
    const q = curateQuery.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.source.toLowerCase().includes(q);
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Clean Editorial Admin Sidebar */}
      <aside className="lg:col-span-3 bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-4 space-y-4 lg:sticky lg:top-20">
        <div className="px-2 pb-3 border-b border-stone-200 dark:border-stone-800 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-stone-900 dark:text-stone-50 truncate">
              {ROLE_META[userRole].label}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate" dir="ltr">
              {user?.email}
            </p>
          </div>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setFeedback(null);
                  if (item.id === 'community') {
                    fetchAllCommentsForAdmin().then(setComments).catch(() => {});
                  }
                  if (item.id === 'audience') {
                    void loadAudience();
                  }
                  if (item.id === 'messages') {
                    void loadContactMessages();
                  }
                }}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                    : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums ${
                      active ? 'bg-accent text-white' : 'bg-accent text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Workspace Area */}
      <div className="lg:col-span-9 space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-sm font-bold border ${
              feedback.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                : 'bg-red-50 dark:bg-red-950/40 text-accent border-red-200 dark:border-red-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Section 1: Real Analytics Overview & Charts */}
        {section === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4">
              <div>
                <h1 className="font-display text-lg sm:text-xl font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-accent" />
                  إحصائيات الموقع المباشرة
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  بيانات حقيقية مسجلة من قاعدة البيانات للزيارات وقراءات الأخبار والمشاركات
                </p>
              </div>
              <button
                type="button"
                disabled={analyticsLoading}
                onClick={() => {
                  void loadAnalytics();
                  void loadAudience();
                  fetchAllCommentsForAdmin().then(setComments).catch(() => {});
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy text-white text-xs font-bold hover:bg-navy-light cursor-pointer disabled:opacity-60 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
                <span>تحديث الإحصائيات</span>
              </button>
            </div>

            {/* 5 Real KPI Cards (reconciled with live Firestore collections so counters never drift low) */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
              {[
                {
                  label: 'إجمالي الزيارات',
                  val: Math.max(
                    analyticsSummary.totalVisits,
                    dailyAnalytics.reduce((acc, d) => acc + d.visits, 0),
                    interactions.filter((i) => i.type === 'visit').length,
                  ),
                  icon: Users,
                  accent: 'text-navy dark:text-sky-400',
                },
                {
                  label: 'قراءات الأخبار',
                  val: Math.max(
                    analyticsSummary.totalArticleViews,
                    dailyAnalytics.reduce((acc, d) => acc + d.views, 0),
                    interactions.filter((i) => i.type === 'view').length,
                  ),
                  icon: Eye,
                  accent: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  label: 'المشاركات',
                  val: Math.max(
                    analyticsSummary.totalShares,
                    dailyAnalytics.reduce((acc, d) => acc + d.shares, 0),
                    interactions.filter((i) => i.type === 'share').length,
                  ),
                  icon: Share2,
                  accent: 'text-accent',
                },
                {
                  label: 'المستخدمون المسجلون',
                  val: registeredUsers.length,
                  icon: ShieldCheck,
                  accent: 'text-amber-600 dark:text-amber-400',
                },
                {
                  label: 'التعليقات',
                  val: Math.max(analyticsSummary.totalComments, comments.length),
                  icon: MessageSquare,
                  accent: 'text-indigo-600 dark:text-indigo-400',
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 shadow-sm"
                  >
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                      <span className="text-[11px] font-bold">{stat.label}</span>
                      <Icon className={`w-4 h-4 shrink-0 ${stat.accent}`} />
                    </div>
                    <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {stat.val.toLocaleString('ar-EG')}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Daily Traffic Area Chart */}
              <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-accent" />
                    النشاط اليومي (الزيارات · القراءات · المشاركات)
                  </h2>
                  <span className="text-[11px] font-semibold text-slate-500">آخر 14 يوم</span>
                </div>

                {dailyAnalytics.length === 0 ? (
                  <div className="h-[240px] flex items-center justify-center rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 text-center px-4">
                    لم تُسجّل بيانات يومية بعد — ستظهر تلقائياً مع الزيارات والقراءات الجديدة
                  </div>
                ) : (
                  <div className="h-[250px] w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailyAnalytics} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.45} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v: string) => v.slice(5)}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0b192c',
                            borderColor: '#1e293b',
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="views"
                          name="القراءات"
                          stroke="#059669"
                          fill="#059669"
                          fillOpacity={0.18}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="visits"
                          name="الزيارات"
                          stroke="#0b192c"
                          fill="#0b192c"
                          fillOpacity={0.15}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="shares"
                          name="المشاركات"
                          stroke="#c8102e"
                          fill="#c8102e"
                          fillOpacity={0.18}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Category Breakdown Bar Chart */}
              <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-accent" />
                    توزيع الأخبار حسب القسم
                  </h2>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {feedArticles.length} خبر
                  </span>
                </div>
                <div className="h-[250px] w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.35} horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={96}
                        tick={{ fontSize: 11, fill: '#475569' }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${val} خبر`, 'العدد']}
                        contentStyle={{
                          backgroundColor: '#0b192c',
                          borderColor: '#1e293b',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Top Articles Leaderboard */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm font-extrabold text-navy dark:text-white">
                  أكثر الأخبار قراءة ومشاركة
                </h2>
                <span className="text-[11px] font-semibold text-slate-500">ترتيب مباشر من التفاعل</span>
              </div>
              {topArticles.length === 0 ? (
                <p className="p-6 text-xs text-slate-500 text-center">
                  لا توجد إحصائيات تفصيلية للمقالات بعد — ستظهر تلقائياً عند قراءة الزوار للأخبار ومشاركتها.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs sm:text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-4 font-bold">#</th>
                        <th className="py-2.5 px-4 font-bold">العنوان</th>
                        <th className="py-2.5 px-4 font-bold">القسم</th>
                        <th className="py-2.5 px-4 font-bold text-center">القراءات</th>
                        <th className="py-2.5 px-4 font-bold text-center">المشاركات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {topArticles.map((art, idx) => (
                        <tr key={art.articleId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-extrabold text-accent tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-md truncate">
                            {art.title}
                          </td>
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {art.category}
                          </td>
                          <td className="py-3 px-4 text-center font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {art.views}
                          </td>
                          <td className="py-3 px-4 text-center font-extrabold text-accent tabular-nums">
                            {art.shares}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quick Actions & Control Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <h2 className="text-sm font-extrabold text-navy dark:text-white">إجراءات سريعة</h2>
                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSection('publish')}
                    className="w-full py-3 px-4 rounded-lg bg-accent text-white text-sm font-bold hover:bg-accent-dark cursor-pointer text-right transition-colors"
                  >
                    نشر خبر جديد وإرسال إشعار فوري ←
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('community')}
                    className="w-full py-3 px-4 rounded-lg bg-navy text-white text-sm font-bold hover:bg-navy-light cursor-pointer text-right transition-colors"
                  >
                    إدارة وحذف التعليقات ({comments.length}) ←
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('notifications')}
                    className="w-full py-3 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-right transition-colors"
                  >
                    إرسال تنبيه عاجل لجميع الزوار ←
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-navy dark:text-white">ملخص التحكم الحالي</h2>
                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">الأخبار المنشورة بواسطتك</dt>
                    <dd className="font-bold tabular-nums">{customArticles.length}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">الإشعارات النشطة</dt>
                    <dd className="font-bold tabular-nums">{notifications.length}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">الأخبار المثبتة / المخفية</dt>
                    <dd className="font-bold tabular-nums">
                      {pinnedIds.length} / {hiddenIds.length}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">رسائل تواصل معنا (جديدة)</dt>
                    <dd className="font-bold tabular-nums text-accent">
                      {unreadMessagesCount} / {contactMessages.length}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">المشرفون الإضافيون</dt>
                    <dd className="font-bold tabular-nums">{admins.length}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {/* Section 1A: Contact Us Messages Inbox */}
        {section === 'messages' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50 flex items-center gap-2">
                  <Mail className="w-5 h-5 text-accent" />
                  <span>رسائل نموذج تواصل معنا</span>
                </h1>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  إجمالي الرسائل: {contactMessages.length} · رسائل جديدة غير مقروءة: {unreadMessagesCount}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={contactMessages.length === 0}
                  onClick={handleExportMessagesCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-stone-300 dark:border-stone-700 text-xs font-bold text-stone-800 dark:text-stone-200 hover:border-stone-900 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير CSV</span>
                </button>
                <button
                  type="button"
                  disabled={messagesLoading}
                  onClick={() => void loadContactMessages()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-stone-300 dark:border-stone-700 text-xs font-bold text-stone-800 dark:text-stone-200 hover:border-accent cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${messagesLoading ? 'animate-spin' : ''}`} />
                  <span>تحديث الرسائل</span>
                </button>
              </div>
            </div>

            {/* Filter tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `الكل (${contactMessages.length})` },
                  { id: 'new', label: `جديد (${unreadMessagesCount})` },
                  { id: 'read', label: `مقروء (${contactMessages.filter((m) => m.status === 'read').length})` },
                  { id: 'replied', label: `تم الرد (${contactMessages.filter((m) => m.status === 'replied').length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMessageFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-bold border cursor-pointer transition-colors ${
                    messageFilter === tab.id
                      ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                      : 'bg-white dark:bg-[#1a1918] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-accent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Messages List */}
            {messagesLoading && contactMessages.length === 0 ? (
              <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-10 text-center text-sm text-stone-500">
                جاري تحميل الرسائل...
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-10 text-center text-sm text-stone-500">
                لا توجد رسائل في هذا القسم حالياً.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMessages.map((msg) => {
                  const isBusy = busyMessageId === msg.id;
                  const cleanDigits = (msg.phone || '').replace(/[^\d]/g, '');
                  const waHref = cleanDigits
                    ? cleanDigits.startsWith('01') && cleanDigits.length === 11
                      ? `https://wa.me/2${cleanDigits}`
                      : `https://wa.me/${cleanDigits}`
                    : '';

                  return (
                    <article
                      key={msg.id}
                      className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50">
                              {msg.name}
                            </span>
                            <span aria-hidden="true" className="text-stone-300">·</span>
                            <span
                              className={`font-bold ${
                                msg.status === 'new'
                                  ? 'text-accent'
                                  : msg.status === 'replied'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-stone-500'
                              }`}
                            >
                              {msg.status === 'new' ? 'جديدة' : msg.status === 'replied' ? 'تم الرد' : 'مقروءة'}
                            </span>
                            <span aria-hidden="true" className="text-stone-300">·</span>
                            <span className="text-stone-500 tabular-nums">{formatTimestampArabic(msg.createdAt)}</span>
                          </div>
                          <p className="text-xs font-bold text-stone-700 dark:text-stone-300">
                            الموضوع: {msg.subject || 'رسالة من صفحة تواصل معنا'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.status !== 'read' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyMessageId(msg.id);
                                try {
                                  await updateContactMessageStatus(msg.id, 'read');
                                  setContactMessages((prev) =>
                                    prev.map((m) => (m.id === msg.id ? { ...m, status: 'read' } : m)),
                                  );
                                  showMsg(true, 'تم تحديد الرسالة كمقروءة.');
                                } catch (err) {
                                  showMsg(false, err instanceof Error ? err.message : 'تعذر التحديث.');
                                } finally {
                                  setBusyMessageId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-md border border-stone-300 dark:border-stone-700 text-[11px] font-bold hover:border-stone-900 cursor-pointer disabled:opacity-50"
                            >
                              تحديد كمقروءة
                            </button>
                          )}
                          {msg.status !== 'replied' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyMessageId(msg.id);
                                try {
                                  await updateContactMessageStatus(msg.id, 'replied');
                                  setContactMessages((prev) =>
                                    prev.map((m) => (m.id === msg.id ? { ...m, status: 'replied' } : m)),
                                  );
                                  showMsg(true, 'تم تحديد الرسالة كتم الرد.');
                                } catch (err) {
                                  showMsg(false, err instanceof Error ? err.message : 'تعذر التحديث.');
                                } finally {
                                  setBusyMessageId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              تم الرد
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyMessageId(msg.id);
                              try {
                                await deleteContactMessage(msg.id);
                                setContactMessages((prev) => prev.filter((m) => m.id !== msg.id));
                                showMsg(true, 'تم حذف الرسالة.');
                              } catch (err) {
                                showMsg(false, err instanceof Error ? err.message : 'تعذر حذف الرسالة.');
                              } finally {
                                setBusyMessageId(null);
                              }
                            }}
                            className="p-1.5 rounded-md text-stone-400 hover:text-accent cursor-pointer disabled:opacity-50"
                            title="حذف الرسالة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed whitespace-pre-wrap break-words">
                        {msg.message}
                      </p>

                      {(msg.phone || msg.email) && (
                        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100 dark:border-stone-800 text-xs">
                          {msg.phone && (
                            <>
                              <a
                                href={`tel:${msg.phone.replace(/[^\d+]/g, '')}`}
                                dir="ltr"
                                className="inline-flex items-center gap-1.5 font-bold text-stone-800 dark:text-stone-200 hover:text-accent"
                              >
                                <Phone className="w-3.5 h-3.5 text-accent" />
                                <span>{msg.phone}</span>
                              </a>
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>واتساب</span>
                                </a>
                              )}
                            </>
                          )}
                          {msg.email && (
                            <a
                              href={`mailto:${msg.email}`}
                              dir="ltr"
                              className="inline-flex items-center gap-1.5 font-bold text-stone-700 dark:text-stone-300 hover:text-accent"
                            >
                              <Mail className="w-3.5 h-3.5 text-stone-400" />
                              <span>{msg.email}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Section 1B: Registered Users, Roles & Live Interactions Log */}
        {section === 'audience' && (
          <AdminAudiencePanel
            users={registeredUsers}
            admins={admins}
            interactions={interactions}
            loading={audienceLoading}
            currentUserUid={user?.uid}
            canManageRoles={isFullAdmin}
            onRefresh={() => {
              void loadAudience();
              fetchAdmins().then(setAdmins).catch(() => {});
            }}
            onChangeUserRole={handleChangeUserRole}
            onAddManualAdmin={handleAddAdminMember}
          />
        )}

        {/* Section 2: Publish & Share News */}
        {section === 'publish' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveArticle}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 grid grid-cols-1 xl:grid-cols-12 gap-6"
            >
              <div className="xl:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                    {editingId ? 'تعديل مقال' : 'نشر ومشاركة خبر جديد'}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetComposer}
                      className="text-xs font-bold text-slate-500 hover:text-accent cursor-pointer"
                    >
                      إلغاء التعديل
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleTitleMax}
                  placeholder="عنوان الخبر..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  >
                    {NEWS_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="المصدر"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  >
                    <option value="published">منشور للزوار</option>
                    <option value="draft">مسودة</option>
                  </select>
                </div>

                <textarea
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleExcerptMax}
                  rows={2}
                  placeholder="ملخص سريع للخبر..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleBodyMax}
                  rows={5}
                  placeholder="التفاصيل الكاملة للخبر أو البيان..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm leading-relaxed text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />

                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {PRESET_COVERS.map((p) => (
                      <button
                        key={p.url}
                        type="button"
                        onClick={() => setImage(p.url)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          image === p.url
                            ? 'bg-accent text-white border-accent'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                      placeholder="رابط الصورة"
                      dir="ltr"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="url"
                      value={link}
                      onChange={(e) => setLink(e.target.value)}
                      placeholder="رابط مصدر خارجي (اختياري)"
                      dir="ltr"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="xl:col-span-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 relative">
                      <NewsImage src={image} alt="معاينة" category={category} className="w-full h-full object-cover" />
                      {isBreaking && (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded bg-accent text-white text-[11px] font-bold">
                          عاجل
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        <span className="text-accent font-bold">{category}</span> · {source}
                      </p>
                      <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                        {title || 'معاينة عنوان الخبر'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>تثبيت في السلايدر الرئيسي</span>
                      <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} className="accent-accent w-4 h-4" />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>إضافة لشريط عاجل</span>
                      <input type="checkbox" checked={isBreaking} onChange={(e) => setIsBreaking(e.target.checked)} className="accent-accent w-4 h-4" />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-slate-200 dark:border-slate-700 text-accent">
                      <span>إرسال إشعار فوري لكل الزوار</span>
                      <input type="checkbox" checked={sendAlert} onChange={(e) => setSendAlert(e.target.checked)} className="accent-accent w-4 h-4" />
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-xl bg-accent text-white text-sm font-bold hover:bg-accent-dark cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'جاري النشر...' : editingId ? 'حفظ التعديلات' : 'نشر الخبر الآن'}
                </button>
              </div>
            </form>

            {/* Published custom articles table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-extrabold text-slate-900 dark:text-white">
                الأخبار المنشورة بواسطتك ({customArticles.length})
              </div>
              {customArticles.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">لم تقم بنشر أخبار خاصة بعد.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {customArticles.map((art) => (
                    <li key={art.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{art.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {art.category} · {art.status === 'draft' ? 'مسودة' : 'منشور'}
                          {art.isPinned && ' · مثبت'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(art.id);
                            setTitle(art.title);
                            setCategory(art.category);
                            setSource(art.source);
                            setExcerpt(art.excerpt);
                            setBody(art.body || '');
                            setImage(art.image || FALLBACK_IMAGES.ministry);
                            setLink(art.link);
                            setStatus(art.status === 'draft' ? 'draft' : 'published');
                            setIsPinned(Boolean(art.isPinned));
                            setIsBreaking(Boolean(art.isBreaking));
                            setSendAlert(false);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-accent cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteCustomArticle(art.id);
                              setCustomArticles((p) => p.filter((x) => x.id !== art.id));
                              onDataChanged();
                              showMsg(true, 'تم حذف الخبر بنجاح.');
                            } catch (err) {
                              showMsg(false, err instanceof Error ? err.message : 'تعذر حذف الخبر.');
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-accent cursor-pointer"
                          title="حذف الخبر"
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

        {/* Section 3: Notifications Manager */}
        {section === 'notifications' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSendNotification}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                إرسال إشعار فوري لجميع الزوار
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  maxLength={SCHEMA_LIMITS.notifTitleMax}
                  placeholder="عنوان الإشعار..."
                  className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                />
                <select
                  value={notifType}
                  onChange={(e) => setNotifType(e.target.value as NotificationType)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <option value="breaking">عاجل</option>
                  <option value="article">خبر جديد</option>
                  <option value="announcement">تنويه هام</option>
                </select>
              </div>
              <textarea
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                rows={2}
                placeholder="تفاصيل مختصرة..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex flex-wrap gap-3">
                <input
                  type="url"
                  value={notifLink}
                  onChange={(e) => setNotifLink(e.target.value)}
                  placeholder="رابط اختياري (https://...)"
                  dir="ltr"
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-xl bg-accent text-white text-sm font-bold hover:bg-accent-dark cursor-pointer disabled:opacity-60"
                >
                  إرسال الآن
                </button>
              </div>
            </form>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-extrabold">
                سجل الإشعارات ({notifications.length})
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.map((n) => (
                  <li key={n.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{n.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {n.type === 'breaking' ? 'عاجل' : n.type === 'article' ? 'خبر جديد' : 'تنويه'} ·{' '}
                        {formatTimestampArabic(n.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteNotification(n.id);
                          showMsg(true, 'تم حذف الإشعار.');
                        } catch (err) {
                          showMsg(false, err instanceof Error ? err.message : 'تعذر حذف الإشعار.');
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-accent cursor-pointer"
                      title="حذف الإشعار"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Section 4: Curate Feed */}
        {section === 'curate' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={curateQuery}
                onChange={(e) => setCurateQuery(e.target.value)}
                placeholder="ابحث لتثبيت أو إخفاء خبر..."
                className="flex-1 min-w-[220px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveSettings(pinnedIds, hiddenIds)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white text-xs font-bold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                حفظ التغييرات
              </button>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {curatedList.slice(0, 40).map((art) => {
                const pinned = pinnedIds.includes(art.id);
                const hidden = hiddenIds.includes(art.id);
                return (
                  <li key={art.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{art.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {art.source} · {art.category}
                        {pinned && ' · مثبت'}
                        {hidden && ' · مخفي'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPinnedIds((p) =>
                            p.includes(art.id)
                              ? p.filter((x) => x !== art.id)
                              : [art.id, ...p].slice(0, SCHEMA_LIMITS.pinnedMaxItems),
                          )
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          pinned ? 'bg-accent text-white border-accent' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        <span>{pinned ? 'إلغاء' : 'تثبيت'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHiddenIds((h) =>
                            h.includes(art.id)
                              ? h.filter((x) => x !== art.id)
                              : [art.id, ...h].slice(0, SCHEMA_LIMITS.hiddenMaxItems),
                          )
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          hidden
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{hidden ? 'إظهار' : 'إخفاء'}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Section 5: Settings */}
        {section === 'settings' && (
          <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-extrabold text-stone-900 dark:text-stone-50">
                الهوية، شريط عاجل، وبيانات المطور والتواصل
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                تظهر بيانات رقم التواصل والبريد ونبذة المطور مباشرة في صفحتي «عن المطور» و«تواصل معنا» وأسفل الموقع.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">اسم الموقع</label>
                <input
                  type="text"
                  value={portalTitle}
                  onChange={(e) => setPortalTitle(e.target.value)}
                  className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">القائم على الموقع (يظهر في الفوتر)</label>
                <input
                  type="text"
                  value={credit}
                  onChange={(e) => setCredit(e.target.value)}
                  className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-4">
              <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-100">
                بيانات المطور ورقم التواصل العام
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1.5">اسم المطور</label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.developerNameMax}
                    value={developerName}
                    onChange={(e) => setDeveloperName(e.target.value)}
                    placeholder="محمد رمضان الحرباوي"
                    className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">رقم التواصل (هاتف / واتساب)</label>
                  <input
                    type="tel"
                    dir="ltr"
                    maxLength={SCHEMA_LIMITS.phoneMax}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm text-right"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">البريد الإلكتروني للتواصل</label>
                  <input
                    type="email"
                    dir="ltr"
                    maxLength={SCHEMA_LIMITS.emailMax}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm text-right"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">نبذة عن المطور (اختياري)</label>
                <textarea
                  rows={3}
                  maxLength={SCHEMA_LIMITS.developerBioMax}
                  value={developerBio}
                  onChange={(e) => setDeveloperBio(e.target.value)}
                  placeholder="اكتب نبذة مختصرة عنك أو عن خبرتك تظهر في صفحة عن المطور..."
                  className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm leading-relaxed"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
              <label className="block text-xs font-bold mb-1.5">عناوين شريط عاجل (سطر لكل عنوان، حد أقصى 5)</label>
              <textarea
                value={breakingText}
                onChange={(e) => setBreakingText(e.target.value)}
                rows={4}
                className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 py-2.5 text-sm leading-relaxed"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveSettings()}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-accent text-white text-sm font-bold hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              حفظ الإعدادات
            </button>
          </div>
        )}

        {/* Section 6: Comments & Admins */}
        {section === 'community' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold text-navy dark:text-white">
                  إدارة التعليقات ({comments.length})
                </h2>
                <button
                  type="button"
                  onClick={() => fetchAllCommentsForAdmin().then(setComments).catch(() => showMsg(false, 'تعذر تحديث التعليقات.'))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-accent cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>تحديث</span>
                </button>
              </div>
              {comments.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد تعليقات حالياً.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {comments.map((c) => {
                    const isBusy = busyCommentId === c.id;
                    return (
                      <li key={c.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500">
                            <span className="font-bold text-slate-900 dark:text-white">{c.authorName}</span> ·{' '}
                            {formatTimestampArabic(c.createdAt)} ·{' '}
                            <span className={c.status === 'hidden' ? 'text-accent font-bold' : 'text-emerald-600 font-bold'}>
                              {c.status === 'hidden' ? 'مخفي' : 'ظاهر'}
                            </span>
                          </p>
                          <p className="text-sm mt-1 text-slate-800 dark:text-slate-200 break-words">{c.text}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyCommentId(c.id);
                              try {
                                const next = c.status === 'visible' ? 'hidden' : 'visible';
                                await setCommentStatus(c.id, next);
                                setComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: next } : x)));
                                showMsg(true, next === 'hidden' ? 'تم إخفاء التعليق عن الزوار.' : 'تم إظهار التعليق.');
                              } catch (err) {
                                showMsg(false, err instanceof Error ? err.message : 'تعذر تعديل حالة التعليق.');
                              } finally {
                                setBusyCommentId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-navy cursor-pointer disabled:opacity-50"
                          >
                            {c.status === 'visible' ? 'إخفاء' : 'إظهار'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyCommentId(c.id);
                              try {
                                await deleteComment(c.id);
                                void adjustCommentCounter(-1);
                                setComments((prev) => prev.filter((x) => x.id !== c.id));
                                showMsg(true, 'تم حذف التعليق نهائياً بنجاح.');
                              } catch (err) {
                                showMsg(false, err instanceof Error ? err.message : 'تعذر حذف التعليق.');
                              } finally {
                                setBusyCommentId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-accent border border-red-200 dark:border-red-900 text-xs font-bold hover:bg-accent hover:text-white cursor-pointer disabled:opacity-50 transition-colors"
                            title="حذف التعليق نهائياً"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'جاري...' : 'حذف'}</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {isFullAdmin && (
              <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-stone-900 dark:text-stone-50">
                      طاقم الإشراف والأدوار ({admins.length})
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      يمكنك أيضاً تغيير أدوار جميع المستخدمين المسجلين مباشرة من قسم «المستخدمون والأدوار».
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('audience')}
                    className="text-xs font-bold text-accent hover:underline cursor-pointer"
                  >
                    فتح جدول المستخدمين ←
                  </button>
                </div>
                <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase UID"
                    dir="ltr"
                    className="rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="البريد الإلكتروني"
                    dir="ltr"
                    className="rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="الاسم"
                    className="rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as StaffRole)}
                      className="flex-1 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1a1918] px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="admin">مشرف عام</option>
                      <option value="editor">محرر أخبار</option>
                      <option value="moderator">مراقب تعليقات</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded-md bg-stone-900 dark:bg-accent text-white text-xs font-bold cursor-pointer"
                    >
                      إضافة
                    </button>
                  </div>
                </form>
                {admins.length > 0 && (
                  <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                    {admins.map((adm) => {
                      const admRole: StaffRole =
                        adm.role === 'editor' || adm.role === 'moderator' ? adm.role : 'admin';
                      return (
                        <li key={adm.uid} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                          <div>
                            <span className="font-bold text-stone-900 dark:text-stone-100">{adm.displayName}</span>
                            <span className="text-xs text-stone-500 mr-2" dir="ltr">{adm.email}</span>
                          </div>
                          {user?.uid !== adm.uid ? (
                            <div className="flex items-center gap-2">
                              <select
                                value={admRole}
                                onChange={(e) =>
                                  void handleChangeUserRole(
                                    { uid: adm.uid, email: adm.email, displayName: adm.displayName },
                                    e.target.value as StaffRole,
                                  )
                                }
                                className="rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1a1918] px-2.5 py-1 text-xs font-bold cursor-pointer"
                              >
                                <option value="admin">مشرف عام</option>
                                <option value="editor">محرر أخبار</option>
                                <option value="moderator">مراقب تعليقات</option>
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleChangeUserRole(
                                    { uid: adm.uid, email: adm.email, displayName: adm.displayName },
                                    'reader',
                                  )
                                }
                                className="text-xs font-bold text-accent hover:underline cursor-pointer"
                              >
                                إزالة
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-bold text-stone-500">{ROLE_META[admRole].label} (أنت)</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
