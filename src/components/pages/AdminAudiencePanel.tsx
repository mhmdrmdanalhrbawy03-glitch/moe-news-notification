import { useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  Download,
  Eye,
  LogIn,
  MessageSquare,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatTimestampArabic } from '../../lib/newsUtils';
import {
  InteractionLogRow,
  InteractionType,
  RegisteredUserRow,
} from '../../services/analyticsService';
import {
  AdminMember,
  isBootstrapAdminEmail,
  ROLE_META,
  StaffRole,
  UserRole,
} from '../../types';

interface AdminAudiencePanelProps {
  users: RegisteredUserRow[];
  admins: AdminMember[];
  interactions: InteractionLogRow[];
  loading: boolean;
  currentUserUid?: string;
  canManageRoles: boolean;
  onRefresh: () => void;
  onChangeUserRole: (
    user: { uid: string; email: string; displayName: string },
    nextRole: 'reader' | StaffRole,
  ) => Promise<void>;
  onAddManualAdmin: (input: {
    uid: string;
    email: string;
    displayName: string;
    role: StaffRole;
  }) => Promise<boolean>;
}

const AUTH_METHOD_LABELS: Record<string, { label: string; cls: string }> = {
  google: { label: 'Google', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
  phone: { label: 'رقم هاتف', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  email: { label: 'بريد إلكتروني', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
  quick: { label: 'اسم وهاتف (سريع)', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  guest: { label: 'زائر غير مسجل', cls: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300' },
};

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  owner: 'bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 border-stone-900 dark:border-stone-100',
  admin: 'bg-red-50 text-accent border-red-200 dark:bg-red-950/40 dark:border-red-900/60',
  editor: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/60',
  moderator: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60',
  reader: 'bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
};

const INTERACTION_META: Record<InteractionType, { label: string; icon: React.ElementType; cls: string }> = {
  visit: { label: 'زيارة', icon: Users, cls: 'text-sky-700 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-300' },
  view: { label: 'قراءة خبر', icon: Eye, cls: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300' },
  share: { label: 'مشاركة', icon: Share2, cls: 'text-accent bg-red-50 dark:bg-red-950/50 dark:text-red-300' },
  bookmark: { label: 'حفظ خبر', icon: Bookmark, cls: 'text-amber-700 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300' },
  comment: { label: 'تعليق', icon: MessageSquare, cls: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300' },
  login: { label: 'تسجيل دخول', icon: LogIn, cls: 'text-purple-700 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-300' },
};

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function AdminAudiencePanel({
  users,
  admins,
  interactions,
  loading,
  currentUserUid,
  canManageRoles,
  onRefresh,
  onChangeUserRole,
  onAddManualAdmin,
}: AdminAudiencePanelProps) {
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'staff' | UserRole>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | InteractionType>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [manualUid, setManualUid] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualRole, setManualRole] = useState<StaffRole>('admin');
  const [addingManual, setAddingManual] = useState(false);

  const adminByUid = useMemo(() => {
    const map = new Map<string, AdminMember>();
    for (const adm of admins) {
      map.set(adm.uid, adm);
    }
    return map;
  }, [admins]);

  const getUserRole = (u: { uid: string; email?: string }): UserRole => {
    if (isBootstrapAdminEmail(u.email)) return 'owner';
    const adm = adminByUid.get(u.uid);
    if (!adm) return 'reader';
    return adm.role === 'editor' || adm.role === 'moderator' || adm.role === 'admin'
      ? adm.role
      : 'admin';
  };

  // Merge admins who haven't appeared in users collection yet so no staff member is hidden
  const unifiedUsers = useMemo(() => {
    const byUid = new Map<string, RegisteredUserRow>();
    for (const u of users) byUid.set(u.uid, u);
    for (const adm of admins) {
      if (!byUid.has(adm.uid)) {
        byUid.set(adm.uid, {
          uid: adm.uid,
          displayName: adm.displayName || 'مشرف',
          email: adm.email || '',
          phone: '',
          photoURL: '',
          authMethod: 'google',
          updatedAt: adm.createdAt,
          lastSeenAt: adm.createdAt,
        });
      }
    }
    return Array.from(byUid.values());
  }, [users, admins]);

  const roleCounts = useMemo(() => {
    const counts = { all: unifiedUsers.length, staff: 0, owner: 0, admin: 0, editor: 0, moderator: 0, reader: 0 };
    for (const u of unifiedUsers) {
      const r = getUserRole(u);
      counts[r] += 1;
      if (r !== 'reader') counts.staff += 1;
    }
    return counts;
  }, [unifiedUsers, adminByUid]);

  const uniqueVisitorCount = useMemo(() => {
    const ids = new Set(interactions.map((i) => i.visitorId).filter(Boolean));
    return ids.size;
  }, [interactions]);

  const userInteractionCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of interactions) {
      if (ev.userId && ev.userId !== 'guest') {
        map.set(ev.userId, (map.get(ev.userId) || 0) + 1);
      }
    }
    return map;
  }, [interactions]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return unifiedUsers.filter((u) => {
      const role = getUserRole(u);
      if (roleFilter === 'staff' && role === 'reader') return false;
      if (roleFilter !== 'all' && roleFilter !== 'staff' && role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [unifiedUsers, userSearch, roleFilter, adminByUid]);

  const filteredInteractions = useMemo(() => {
    if (typeFilter === 'all') return interactions;
    return interactions.filter((ev) => ev.type === typeFilter);
  }, [interactions, typeFilter]);

  const shareCount = useMemo(
    () => interactions.filter((i) => i.type === 'share').length,
    [interactions],
  );

  const handleExportUsersCsv = () => {
    const headers = ['الاسم', 'الدور', 'البريد الإلكتروني', 'رقم الهاتف', 'وسيلة الدخول', 'التفاعلات', 'المعرف UID'];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredUsers.map((u) =>
        [
          u.displayName,
          ROLE_META[getUserRole(u)].label,
          u.email,
          u.phone,
          u.authMethod || '',
          userInteractionCounts.get(u.uid) || 0,
          u.uid,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users-roles-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingManual(true);
    try {
      const ok = await onAddManualAdmin({
        uid: manualUid,
        email: manualEmail,
        displayName: manualName,
        role: manualRole,
      });
      if (ok) {
        setManualUid('');
        setManualEmail('');
        setManualName('');
        setManualRole('admin');
        setShowAddForm(false);
      }
    } finally {
      setAddingManual(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg px-5 py-4">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-accent" />
            <span>المستخدمون، الأدوار وسجل التفاعلات</span>
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            يمكنك ترقية أي مستخدم مسجل أو تغيير دوره مباشرة من الجدول (مالك · مشرف عام · محرر أخبار · مراقب تعليقات · قارئ)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageRoles && (
            <button
              type="button"
              onClick={() => setShowAddForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-white text-xs font-bold hover:opacity-90 cursor-pointer transition-opacity"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة مشرف بالـ UID</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportUsersCsv}
            disabled={filteredUsers.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold hover:border-stone-900 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير CSV</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {/* Inline Manual Admin Form */}
      {canManageRoles && showAddForm && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-white dark:bg-[#1a1918] border border-accent/30 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 flex items-center gap-2">
              <Shield className="w-4 h-4 text-accent" />
              <span>إضافة أو ترقية عضو فريق عبر المعرف (Firebase UID)</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs font-bold text-stone-500 hover:text-accent cursor-pointer"
            >
              إغلاق
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={manualUid}
              onChange={(e) => setManualUid(e.target.value)}
              placeholder="Firebase UID"
              dir="ltr"
              className="rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
            />
            <input
              type="text"
              required
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="الاسم الكامل"
              className="rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
            />
            <input
              type="email"
              value={manualEmail}
              onChange={(e) => setManualEmail(e.target.value)}
              placeholder="البريد الإلكتروني (موصى به)"
              dir="ltr"
              className="rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
            />
            <div className="flex gap-2">
              <select
                value={manualRole}
                onChange={(e) => setManualRole(e.target.value as StaffRole)}
                className="flex-1 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1a1918] px-2.5 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
              >
                <option value="admin">مشرف عام</option>
                <option value="editor">محرر أخبار</option>
                <option value="moderator">مراقب تعليقات</option>
              </select>
              <button
                type="submit"
                disabled={addingManual}
                className="px-4 py-2 rounded-md bg-accent text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {addingManual ? 'جاري...' : 'حفظ'}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            ملاحظة أمنية: للدخول إلى لوحة التحكم وتنفيذ مهام الإشراف، يجب أن يسجّل العضو دخوله بحساب Google أو بريد إلكتروني موثّق.
          </p>
        </form>
      )}

      {/* Audience KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { label: 'إجمالي المستخدمين', val: unifiedUsers.length, icon: UserCheck, color: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'طاقم الإدارة والإشراف', val: roleCounts.staff, icon: ShieldCheck, color: 'text-accent' },
          { label: 'الأجهزة / الزوار الفريدون', val: uniqueVisitorCount, icon: Users, color: 'text-stone-700 dark:text-stone-300' },
          { label: 'مشاركات الروابط الأخيرة', val: shareCount, icon: Share2, color: 'text-amber-700 dark:text-amber-400' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-4 space-y-2"
            >
              <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
                <span className="text-[11px] font-bold">{item.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
              </div>
              <p className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50 tabular-nums">
                {item.val.toLocaleString('ar-EG')}
              </p>
            </div>
          );
        })}
      </div>

      {/* Role Legend Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
        {(['admin', 'editor', 'moderator', 'reader'] as const).map((r) => (
          <div
            key={r}
            className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-md px-3 py-2 flex items-start gap-2"
          >
            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${ROLE_BADGE_STYLES[r]}`}>
              {ROLE_META[r].shortLabel}
            </span>
            <span className="text-stone-600 dark:text-stone-400 leading-snug">{ROLE_META[r].description}</span>
          </div>
        ))}
      </div>

      {/* Registered Users Table with Direct Role Switcher */}
      <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50">
              قائمة المستخدمين والأدوار ({filteredUsers.length})
            </h2>
            <div className="relative min-w-[210px] flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="بحث بالاسم أو الهاتف أو البريد..."
                className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent pr-9 pl-3 py-1.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              ['all', `الكل (${roleCounts.all})`],
              ['staff', `فريق الإدارة (${roleCounts.staff})`],
              ['admin', `مشرف عام (${roleCounts.admin})`],
              ['editor', `محرر (${roleCounts.editor})`],
              ['moderator', `مراقب (${roleCounts.moderator})`],
              ['reader', `قراء (${roleCounts.reader})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`px-3 py-1 rounded-md text-xs font-bold border cursor-pointer transition-colors ${
                  roleFilter === key
                    ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                    : 'bg-transparent text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-accent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <p className="p-6 text-xs text-stone-500 text-center">
            {loading ? 'جاري تحميل قائمة المستخدمين...' : 'لا يوجد مستخدمون مسجلون مطابقون للبحث.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-stone-50 dark:bg-stone-900/50 text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="py-2.5 px-4 font-bold">المستخدم</th>
                  <th className="py-2.5 px-4 font-bold">الدور والصلاحية</th>
                  <th className="py-2.5 px-4 font-bold">وسيلة الدخول</th>
                  <th className="py-2.5 px-4 font-bold">رقم الهاتف / البريد</th>
                  <th className="py-2.5 px-4 font-bold text-center">التفاعلات</th>
                  <th className="py-2.5 px-4 font-bold">آخر نشاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredUsers.map((u) => {
                  const role = getUserRole(u);
                  const isProtectedOwner = role === 'owner';
                  const isSelf = currentUserUid === u.uid;
                  const methodKey = u.authMethod || (u.phone ? 'phone' : u.email ? 'google' : 'quick');
                  const method = AUTH_METHOD_LABELS[methodKey] || AUTH_METHOD_LABELS.guest;
                  const evCount = userInteractionCounts.get(u.uid) || 0;
                  const rowBusy = busyUid === u.uid;

                  return (
                    <tr key={u.uid} className="hover:bg-stone-50 dark:hover:bg-stone-900/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-extrabold text-xs flex items-center justify-center shrink-0">
                              {(u.displayName || 'ق').slice(0, 1)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-stone-900 dark:text-stone-100 truncate flex items-center gap-1.5">
                              <span>{u.displayName || 'قارئ'}</span>
                              {isSelf && (
                                <span className="text-[10px] font-bold text-accent">(أنت)</span>
                              )}
                            </p>
                            <p className="text-[10px] text-stone-400 font-mono truncate" dir="ltr">
                              {u.uid.slice(0, 12)}…
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {canManageRoles && !isProtectedOwner && !isSelf ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={role}
                              disabled={rowBusy}
                              onChange={async (e) => {
                                const nextRole = e.target.value as 'reader' | StaffRole;
                                if (nextRole === role) return;
                                setBusyUid(u.uid);
                                try {
                                  await onChangeUserRole(
                                    { uid: u.uid, email: u.email, displayName: u.displayName },
                                    nextRole,
                                  );
                                } finally {
                                  setBusyUid(null);
                                }
                              }}
                              aria-label={`تغيير دور ${u.displayName}`}
                              className={`rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer focus:outline-none focus:border-accent disabled:opacity-50 ${ROLE_BADGE_STYLES[role]}`}
                            >
                              <option value="reader">قارئ عادي</option>
                              <option value="moderator">مراقب تعليقات</option>
                              <option value="editor">محرر أخبار</option>
                              <option value="admin">مشرف عام</option>
                            </select>
                            {rowBusy && <RefreshCw className="w-3 h-3 animate-spin text-accent" />}
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold ${ROLE_BADGE_STYLES[role]}`}
                          >
                            {isProtectedOwner && <ShieldCheck className="w-3 h-3" />}
                            <span>{ROLE_META[role].label}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${method.cls}`}>
                          {method.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stone-700 dark:text-stone-300 font-semibold whitespace-nowrap" dir="ltr">
                        {u.phone || u.email || '—'}
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold text-accent tabular-nums">
                        {evCount}
                      </td>
                      <td className="py-3 px-4 text-xs text-stone-500 whitespace-nowrap tabular-nums">
                        {formatTimestampArabic(u.lastSeenAt || u.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live Interactions Feed */}
      <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 flex items-center gap-2">
              <Activity className="w-4 h-4 text-accent" />
              <span>سجل التفاعلات المباشر ({filteredInteractions.length})</span>
            </h2>
            <span className="text-[11px] text-stone-500">آخر 120 نشاط</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              ['all', 'الكل'],
              ['visit', 'زيارات'],
              ['view', 'قراءات'],
              ['share', 'مشاركات'],
              ['comment', 'تعليقات'],
              ['bookmark', 'محفوظات'],
              ['login', 'تسجيل دخول'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-3 py-1 rounded-md text-xs font-bold border cursor-pointer transition-colors ${
                  typeFilter === key
                    ? 'bg-accent text-white border-accent'
                    : 'bg-transparent text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-accent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredInteractions.length === 0 ? (
          <p className="p-6 text-xs text-stone-500 text-center">
            {loading ? 'جاري تحميل التفاعلات...' : 'لا توجد تفاعلات مسجلة بهذا التصنيف حتى الآن.'}
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-stone-800 max-h-[520px] overflow-y-auto">
            {filteredInteractions.map((ev) => {
              const meta = INTERACTION_META[ev.type] || INTERACTION_META.visit;
              const Icon = meta.icon;
              return (
                <li key={ev.id} className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-stone-50 dark:hover:bg-stone-900/30">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${meta.cls}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-extrabold text-stone-900 dark:text-stone-100">{ev.userName}</span>
                        {ev.userContact && (
                          <span className="text-[11px] text-stone-500 dark:text-stone-400" dir="ltr">
                            ({ev.userContact})
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>
                      {ev.articleTitle && (
                        <p className="text-xs font-bold text-stone-800 dark:text-stone-200 line-clamp-1">
                          {ev.articleTitle}
                        </p>
                      )}
                      {ev.detail && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1">
                          {ev.detail}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-left shrink-0 space-y-0.5">
                    <p className="text-[11px] font-semibold text-stone-500 tabular-nums whitespace-nowrap">
                      {formatTimestampArabic(ev.createdAt)}
                    </p>
                    {ev.userId === 'guest' && ev.visitorId && (
                      <p className="text-[10px] text-stone-400 font-mono" dir="ltr">
                        {ev.visitorId.slice(0, 8)}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
