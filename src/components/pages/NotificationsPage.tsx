import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Coins,
  Megaphone,
  Newspaper,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AlertPreferences, AutoAlertItem } from '../../lib/autoAlertEngine';
import { formatTimestampArabic, timestampToIso } from '../../lib/newsUtils';
import { NEWS_CATEGORIES, NotificationItem, NotificationType } from '../../types';

type CombinedNotification = NotificationItem & {
  isAuto?: boolean;
  reason?: AutoAlertItem['reason'];
  category?: string;
};

interface NotificationsPageProps {
  notifications: CombinedNotification[];
  lastReadAt: number;
  isAdmin: boolean;
  browserAlertsEnabled: boolean;
  alertPrefs: AlertPreferences;
  followedKeywords: string[];
  onEnableBrowserAlerts: () => void;
  onUpdateAlertPrefs: (patch: Partial<AlertPreferences>) => void;
  onToggleFollowCategory: (category: string) => void;
  onTestAlert: () => void;
  onMarkAllRead: () => void;
  onOpenNotification: (item: NotificationItem) => void;
  onDeleteNotification: (item: CombinedNotification) => void;
  onClearAutoAlerts: () => void;
  onOpenAdminNotifications: () => void;
}

const REASON_LABELS: Record<AutoAlertItem['reason'], string> = {
  important: 'تنبيه تلقائي · مهم وعاجل',
  category: 'متابعة قسم',
  keyword: 'متابعة كلمة',
  market: 'تنبيه أسعار وطقس',
};

export function NotificationsPage({
  notifications,
  lastReadAt,
  isAdmin,
  browserAlertsEnabled,
  alertPrefs,
  followedKeywords,
  onEnableBrowserAlerts,
  onUpdateAlertPrefs,
  onToggleFollowCategory,
  onTestAlert,
  onMarkAllRead,
  onOpenNotification,
  onDeleteNotification,
  onClearAutoAlerts,
  onOpenAdminNotifications,
}: NotificationsPageProps) {
  const [filter, setFilter] = useState<'all' | 'auto' | NotificationType>('all');
  const [showPrefs, setShowPrefs] = useState(true);

  const autoCount = useMemo(
    () => notifications.filter((n) => n.isAuto).length,
    [notifications],
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'auto') return notifications.filter((n) => n.isAuto);
    return notifications.filter((n) => n.type === filter);
  }, [notifications, filter]);

  const followedSet = useMemo(
    () => new Set(alertPrefs.followedCategories),
    [alertPrefs.followedCategories],
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="border-b border-stone-300 dark:border-stone-800 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50 leading-tight inline-flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-accent" />
            <span>مركز الإشعارات والمتابعة</span>
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
            إشعارات تلقائية للأخبار المهمة وتغيّر الأسعار وأي قسم أو كلمة تختار متابعتها
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrefs((prev) => !prev)}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md border border-stone-300 dark:border-stone-700 text-xs font-bold text-stone-800 dark:text-stone-200 hover:border-stone-900 cursor-pointer"
          >
            <Settings2 className="w-4 h-4" />
            <span>{showPrefs ? 'إخفاء الإعدادات' : 'إعدادات المتابعة'}</span>
          </button>

          <button
            type="button"
            onClick={onMarkAllRead}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md border border-stone-300 dark:border-stone-700 text-xs font-bold text-stone-800 dark:text-stone-200 hover:border-stone-900 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            تحديد كمقروء
          </button>

          {!browserAlertsEnabled && typeof window !== 'undefined' && 'Notification' in window && (
            <button
              type="button"
              onClick={onEnableBrowserAlerts}
              className="h-9 px-3.5 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-bold cursor-pointer hover:bg-accent dark:hover:bg-accent dark:hover:text-white"
            >
              تفعيل تنبيهات الجهاز
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminNotifications}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-accent text-white text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إرسال إشعار
            </button>
          )}
        </div>
      </div>

      {/* Automatic Alerts & Section Following Control Center */}
      {showPrefs && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-navy dark:text-white inline-flex items-center gap-2">
                <BellRing className="w-4 h-4 text-accent" />
                <span>تخصيص الإشعارات التلقائية ومتابعة الأقسام</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                أنت تتابع الآن <strong className="text-accent tabular-nums">{alertPrefs.followedCategories.length}</strong> أقسام
                {followedKeywords.length > 0 && (
                  <>
                    {' '}و<strong className="text-navy dark:text-gold tabular-nums">{followedKeywords.length}</strong> كلمات مفتاحية
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onTestAlert}
              className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-navy hover:text-white dark:hover:bg-accent text-[11px] font-bold text-navy dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              <span>تجربة الإشعار والصوت</span>
            </button>
          </div>

          {/* Smart Auto-Alert Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onUpdateAlertPrefs({ importantEnabled: !alertPrefs.importantEnabled })}
              className={`p-3.5 rounded-xl border text-right flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                alertPrefs.importantEnabled
                  ? 'bg-red-50/70 dark:bg-red-950/25 border-accent/50'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-navy dark:text-white">الأخبار العاجلة والمهمة</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  تنبيه فوري بالقرارات الرسمية والبيانات العاجلة
                </p>
              </div>
              <Zap className={`w-4 h-4 shrink-0 mt-0.5 ${alertPrefs.importantEnabled ? 'text-accent' : 'text-slate-400'}`} />
            </button>

            <button
              type="button"
              onClick={() => onUpdateAlertPrefs({ marketEnabled: !alertPrefs.marketEnabled })}
              className={`p-3.5 rounded-xl border text-right flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                alertPrefs.marketEnabled
                  ? 'bg-amber-50/80 dark:bg-amber-950/25 border-gold/60'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-navy dark:text-white">الدولار والذهب والطقس</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  إشعار تلقائي عند تحرك الأسعار أو الأمطار
                </p>
              </div>
              <Coins className={`w-4 h-4 shrink-0 mt-0.5 ${alertPrefs.marketEnabled ? 'text-amber-600 dark:text-gold' : 'text-slate-400'}`} />
            </button>

            <button
              type="button"
              onClick={() => onUpdateAlertPrefs({ soundEnabled: !alertPrefs.soundEnabled })}
              className={`p-3.5 rounded-xl border text-right flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                alertPrefs.soundEnabled
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-400/60'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-navy dark:text-white">صوت التنبيه</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {alertPrefs.soundEnabled ? 'مفعّل — نغمة خفيفة عند وصول إشعار' : 'مكتوم حالياً'}
                </p>
              </div>
              {alertPrefs.soundEnabled ? (
                <Volume2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
              )}
            </button>
          </div>

          {/* Section Following Chips */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-navy dark:text-white">
                اضغط على أي قسم لمتابعته واستلام إشعاراته تلقائياً:
              </p>
              {alertPrefs.followedCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateAlertPrefs({ followedCategories: [] })}
                  className="text-[11px] font-bold text-accent hover:underline cursor-pointer"
                >
                  إلغاء متابعة الكل
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {NEWS_CATEGORIES.map((cat) => {
                const active = followedSet.has(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onToggleFollowCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-accent text-white border-accent shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-navy dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-accent'
                    }`}
                  >
                    {active ? <BellRing className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5 opacity-60" />}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {followedKeywords.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-navy dark:text-slate-200">كلمات رادار المتابعة الفعّالة:</span>
              {followedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="px-2 py-0.5 rounded bg-navy/10 dark:bg-white/10 text-navy dark:text-gold font-bold"
                >
                  #{kw}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'all' as const, label: 'الكل' },
            { id: 'auto' as const, label: `تلقائي ومتابعة (${autoCount})` },
            { id: 'breaking' as const, label: 'عاجل' },
            { id: 'article' as const, label: 'أخبار جديدة' },
            { id: 'announcement' as const, label: 'تنويهات' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                filter === t.id
                  ? 'bg-navy dark:bg-accent text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-navy dark:text-slate-300 hover:border-accent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {autoCount > 0 && (
          <button
            type="button"
            onClick={onClearAutoAlerts}
            className="text-[11px] font-bold text-slate-500 hover:text-accent inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>مسح التنبيهات التلقائية</span>
          </button>
        )}
      </div>

      {/* Feed */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 shadow-sm">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <p className="font-display text-lg font-bold text-navy dark:text-white">
              لا توجد إشعارات في هذا التصنيف حالياً
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              فعّل متابعة أي قسم بالأعلى، وسيصلك تنبيه تلقائي فور وصول أي خبر جديد أو عاجل أو تحرّك في الأسعار.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isUnread = new Date(timestampToIso(item.createdAt)).getTime() > lastReadAt;
            const Icon =
              item.reason === 'market'
                ? Coins
                : item.type === 'breaking'
                ? Zap
                : item.type === 'article'
                ? Newspaper
                : Megaphone;
            const label = item.isAuto && item.reason
              ? REASON_LABELS[item.reason]
              : item.type === 'breaking'
              ? 'عاجل'
              : item.type === 'article'
              ? 'خبر جديد'
              : 'تنويه';
            const badgeColor =
              item.reason === 'market'
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-gold'
                : item.type === 'breaking'
                ? 'bg-red-50 dark:bg-red-950/50 text-accent'
                : item.type === 'article'
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300';

            return (
              <div
                key={item.id}
                className={`p-5 flex items-start gap-4 ${
                  isUnread ? 'bg-red-50/35 dark:bg-red-950/15' : ''
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${badgeColor}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotification(item)}
                  className="flex-1 min-w-0 text-right group cursor-pointer space-y-1"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-accent">{label}</span>
                    {item.category && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-navy dark:text-slate-300">{item.category}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatTimestampArabic(item.createdAt)}</span>
                    {isUnread && <span className="font-bold text-accent">· جديد</span>}
                  </div>
                  <h2 className="font-display text-base font-bold text-navy dark:text-white group-hover:text-accent transition-colors leading-snug">
                    {item.title}
                  </h2>
                  {item.body && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.body}</p>
                  )}
                </button>
                {(isAdmin || item.isAuto) && (
                  <button
                    type="button"
                    onClick={() => onDeleteNotification(item)}
                    className="p-2 text-slate-400 hover:text-accent cursor-pointer shrink-0"
                    title="حذف الإشعار"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
