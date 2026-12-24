import { useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  Eye,
  LogIn,
  MessageSquare,
  RefreshCw,
  Search,
  Share2,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatTimestampArabic } from '../../lib/newsUtils';
import {
  InteractionLogRow,
  InteractionType,
  RegisteredUserRow,
} from '../../services/analyticsService';

interface AdminAudiencePanelProps {
  users: RegisteredUserRow[];
  interactions: InteractionLogRow[];
  loading: boolean;
  onRefresh: () => void;
}

const AUTH_METHOD_LABELS: Record<string, { label: string; cls: string }> = {
  google: { label: 'Google', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
  phone: { label: 'رقم هاتف', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  email: { label: 'بريد إلكتروني', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
  quick: { label: 'اسم وهاتف (سريع)', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  guest: { label: 'زائر غير مسجل', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

const INTERACTION_META: Record<InteractionType, { label: string; icon: React.ElementType; cls: string }> = {
  visit: { label: 'زيارة', icon: Users, cls: 'text-sky-700 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-300' },
  view: { label: 'قراءة خبر', icon: Eye, cls: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300' },
  share: { label: 'مشاركة', icon: Share2, cls: 'text-accent bg-red-50 dark:bg-red-950/50 dark:text-red-300' },
  bookmark: { label: 'حفظ خبر', icon: Bookmark, cls: 'text-amber-700 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300' },
  comment: { label: 'تعليق', icon: MessageSquare, cls: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300' },
  login: { label: 'تسجيل دخول', icon: LogIn, cls: 'text-purple-700 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-300' },
};

export function AdminAudiencePanel({
  users,
  interactions,
  loading,
  onRefresh,
}: AdminAudiencePanelProps) {
  const [userSearch, setUserSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | InteractionType>('all');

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
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const filteredInteractions = useMemo(() => {
    if (typeFilter === 'all') return interactions;
    return interactions.filter((ev) => ev.type === typeFilter);
  }, [interactions, typeFilter]);

  const shareCount = useMemo(
    () => interactions.filter((i) => i.type === 'share').length,
    [interactions],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-extrabold text-navy dark:text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-accent" />
            المستخدمون وسجل التفاعلات
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تعرّف على كل من سجّل في الموقع وتابع القراءات والمشاركات والتعليقات أولاً بأول (خاص بالمالك فقط)
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy text-white text-xs font-bold hover:bg-navy-light cursor-pointer disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث السجل</span>
        </button>
      </div>

      {/* Audience KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { label: 'المستخدمون المسجلون', val: users.length, icon: UserCheck, color: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'الأجهزة / الزوار الفريدون', val: uniqueVisitorCount, icon: Users, color: 'text-navy dark:text-sky-400' },
          { label: 'التفاعلات المسجلة', val: interactions.length, icon: Activity, color: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'مشاركات الروابط الأخيرة', val: shareCount, icon: Share2, color: 'text-accent' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-[11px] font-bold">{item.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
              </div>
              <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {item.val.toLocaleString('ar-EG')}
              </p>
            </div>
          );
        })}
      </div>

      {/* Registered Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-sm font-extrabold text-navy dark:text-white">
            قائمة المستخدمين المسجلين ({filteredUsers.length})
          </h2>
          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="بحث بالاسم أو الهاتف أو البريد..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 text-center">
            {loading ? 'جاري تحميل قائمة المستخدمين...' : 'لا يوجد مستخدمون مسجلون مطابقون للبحث.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 font-bold">المستخدم</th>
                  <th className="py-2.5 px-4 font-bold">وسيلة الدخول</th>
                  <th className="py-2.5 px-4 font-bold">رقم الهاتف / البريد</th>
                  <th className="py-2.5 px-4 font-bold text-center">التفاعلات</th>
                  <th className="py-2.5 px-4 font-bold">آخر نشاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const methodKey = u.authMethod || (u.phone ? 'phone' : u.email ? 'google' : 'quick');
                  const method = AUTH_METHOD_LABELS[methodKey] || AUTH_METHOD_LABELS.guest;
                  const evCount = userInteractionCounts.get(u.uid) || 0;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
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
                            <div className="w-8 h-8 rounded-full bg-navy/10 dark:bg-slate-800 text-navy dark:text-gold font-extrabold text-xs flex items-center justify-center shrink-0">
                              {(u.displayName || 'ق').slice(0, 1)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-navy dark:text-white truncate">{u.displayName || 'قارئ'}</p>
                            <p className="text-[10px] text-slate-400 font-mono truncate" dir="ltr">
                              {u.uid.slice(0, 10)}…
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${method.cls}`}>
                          {method.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 font-semibold whitespace-nowrap" dir="ltr">
                        {u.phone || u.email || '—'}
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold text-accent tabular-nums">
                        {evCount}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold text-navy dark:text-white">
              سجل التفاعلات المباشر ({filteredInteractions.length})
            </h2>
            <span className="text-[11px] text-slate-500">آخر 120 نشاط</span>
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
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  typeFilter === key
                    ? 'bg-accent text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredInteractions.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 text-center">
            {loading ? 'جاري تحميل التفاعلات...' : 'لا توجد تفاعلات مسجلة بهذا التصنيف حتى الآن.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
            {filteredInteractions.map((ev) => {
              const meta = INTERACTION_META[ev.type] || INTERACTION_META.visit;
              const Icon = meta.icon;
              return (
                <li key={ev.id} className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.cls}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-extrabold text-navy dark:text-white">{ev.userName}</span>
                        {ev.userContact && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400" dir="ltr">
                            ({ev.userContact})
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>
                      {ev.articleTitle && (
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                          {ev.articleTitle}
                        </p>
                      )}
                      {ev.detail && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {ev.detail}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-left shrink-0 space-y-0.5">
                    <p className="text-[11px] font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                      {formatTimestampArabic(ev.createdAt)}
                    </p>
                    {ev.userId === 'guest' && ev.visitorId && (
                      <p className="text-[10px] text-slate-400 font-mono" dir="ltr">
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
