import { Bell, CheckCheck, Megaphone, Newspaper, Trash2, X, Zap } from 'lucide-react';
import { formatTimestampArabic } from '../lib/newsUtils';
import { NotificationItem } from '../types';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: NotificationItem[];
  lastReadAt: number;
  isAdmin: boolean;
  browserAlertsEnabled: boolean;
  onEnableBrowserAlerts: () => void;
  onMarkAllRead: () => void;
  onOpenNotification: (item: NotificationItem) => void;
  onDeleteNotification: (id: string) => void;
  onOpenSendNew: () => void;
  onClose: () => void;
}

function getNotifMeta(type: NotificationItem['type']) {
  if (type === 'breaking') {
    return { label: 'عاجل', icon: Zap, color: 'text-accent bg-red-50 dark:bg-red-950/50' };
  }
  if (type === 'article') {
    return { label: 'خبر جديد', icon: Newspaper, color: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50' };
  }
  return { label: 'تنويه', icon: Megaphone, color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50' };
}

function toMs(ts: unknown): number {
  if (!ts) return Date.now();
  if (typeof ts === 'string') return new Date(ts).getTime() || 0;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().getTime();
  }
  return 0;
}

export function NotificationsDrawer({
  open,
  notifications,
  lastReadAt,
  isAdmin,
  browserAlertsEnabled,
  onEnableBrowserAlerts,
  onMarkAllRead,
  onOpenNotification,
  onDeleteNotification,
  onOpenSendNew,
  onClose,
}: NotificationsDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                الإشعارات والتنبيهات
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">تحديثات فورية من إدارة الموقع</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Actions strip */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-accent cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>تحديد الكل كمقروء</span>
          </button>

          <div className="flex items-center gap-2">
            {!browserAlertsEnabled && typeof window !== 'undefined' && 'Notification' in window && (
              <button
                type="button"
                onClick={onEnableBrowserAlerts}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-accent hover:text-accent cursor-pointer transition-colors"
              >
                تفعيل تنبيهات الجهاز
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSendNew();
                }}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-accent text-white hover:bg-accent-dark cursor-pointer transition-colors"
              >
                + إرسال إشعار
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Bell className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">لا توجد إشعارات حالياً</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                عند نشر خبر عاجل أو بيان جديد من وزارة التربية والتعليم سيظهر لك هنا فوراً.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const meta = getNotifMeta(item.type);
              const Icon = meta.icon;
              const isUnread = toMs(item.createdAt) > lastReadAt;
              return (
                <div
                  key={item.id}
                  className={`p-4 flex items-start gap-3 transition-colors ${
                    isUnread
                      ? 'bg-red-50/40 dark:bg-red-950/20'
                      : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenNotification(item)}
                      className="text-right w-full group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        <span className="font-bold text-accent">{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatTimestampArabic(item.createdAt)}</span>
                        {isUnread && (
                          <span className="font-bold text-accent">· جديد</span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-accent transition-colors leading-snug">
                        {item.title}
                      </p>
                      {item.body && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed line-clamp-2">
                          {item.body}
                        </p>
                      )}
                    </button>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteNotification(item.id)}
                      className="p-1.5 text-slate-400 hover:text-accent cursor-pointer shrink-0"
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
    </div>
  );
}
