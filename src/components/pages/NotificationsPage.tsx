import { useMemo, useState } from 'react';
import { Bell, CheckCheck, Megaphone, Newspaper, Plus, Trash2, Zap } from 'lucide-react';
import { formatTimestampArabic, timestampToIso } from '../../lib/newsUtils';
import { NotificationItem, NotificationType } from '../../types';

interface NotificationsPageProps {
  notifications: NotificationItem[];
  lastReadAt: number;
  isAdmin: boolean;
  browserAlertsEnabled: boolean;
  onEnableBrowserAlerts: () => void;
  onMarkAllRead: () => void;
  onOpenNotification: (item: NotificationItem) => void;
  onDeleteNotification: (id: string) => void;
  onOpenAdminNotifications: () => void;
}

export function NotificationsPage({
  notifications,
  lastReadAt,
  isAdmin,
  browserAlertsEnabled,
  onEnableBrowserAlerts,
  onMarkAllRead,
  onOpenNotification,
  onDeleteNotification,
  onOpenAdminNotifications,
}: NotificationsPageProps) {
  const [filter, setFilter] = useState<'all' | NotificationType>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.type === filter);
  }, [notifications, filter]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">
              مركز الإشعارات والتنبيهات
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              تنبيهات لحظية بكل ما يصدر من أخبار عاجلة وبيانات رسمية
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-accent hover:text-accent cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            تحديد الكل كمقروء
          </button>

          {!browserAlertsEnabled && typeof window !== 'undefined' && 'Notification' in window && (
            <button
              type="button"
              onClick={onEnableBrowserAlerts}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
            >
              تفعيل تنبيهات الجهاز
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminNotifications}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-accent text-white text-xs font-bold hover:bg-accent-dark cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إرسال إشعار
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'all' as const, label: 'الكل' },
          { id: 'breaking' as const, label: 'عاجل' },
          { id: 'article' as const, label: 'أخبار جديدة' },
          { id: 'announcement' as const, label: 'تنويهات' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
              filter === t.id
                ? 'bg-accent text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-accent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
              لا توجد إشعارات في هذا التصنيف
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              عند إرسال أي إشعار جديد سيظهر هنا مباشرة في الوقت الفعلي.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isUnread = new Date(timestampToIso(item.createdAt)).getTime() > lastReadAt;
            const Icon = item.type === 'breaking' ? Zap : item.type === 'article' ? Newspaper : Megaphone;
            const label = item.type === 'breaking' ? 'عاجل' : item.type === 'article' ? 'خبر جديد' : 'تنويه';
            const badgeColor =
              item.type === 'breaking'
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
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${badgeColor}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotification(item)}
                  className="flex-1 min-w-0 text-right group cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-accent">{label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatTimestampArabic(item.createdAt)}</span>
                    {isUnread && <span className="font-bold text-accent">· جديد</span>}
                  </div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-accent transition-colors leading-snug">
                    {item.title}
                  </h2>
                  {item.body && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.body}</p>
                  )}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onDeleteNotification(item.id)}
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
