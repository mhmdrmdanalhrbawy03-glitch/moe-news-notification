import { Bell, Bookmark, Compass, Home, Search } from 'lucide-react';
import { AppPage } from '../../lib/categoryMeta';

interface MobileBottomNavProps {
  activePage: AppPage;
  unreadNotifCount: number;
  bookmarkCount: number;
  onNavigate: (page: AppPage, category?: string) => void;
  onOpenSearch: () => void;
}

export function MobileBottomNav({
  activePage,
  unreadNotifCount,
  bookmarkCount,
  onNavigate,
  onOpenSearch,
}: MobileBottomNavProps) {
  const items: Array<{
    id: string;
    label: string;
    icon: React.ElementType;
    active: boolean;
    badge?: number;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'الرئيسية',
      icon: Home,
      active: activePage === 'home',
      onClick: () => onNavigate('home'),
    },
    {
      id: 'explore',
      label: 'الأقسام',
      icon: Compass,
      active: activePage === 'explore',
      onClick: () => onNavigate('explore'),
    },
    {
      id: 'search',
      label: 'بحث',
      icon: Search,
      active: false,
      onClick: onOpenSearch,
    },
    {
      id: 'notifications',
      label: 'الإشعارات',
      icon: Bell,
      active: activePage === 'notifications',
      badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
      onClick: () => onNavigate('notifications'),
    },
    {
      id: 'saved',
      label: 'المحفوظات',
      icon: Bookmark,
      active: activePage === 'saved',
      badge: bookmarkCount > 0 ? bookmarkCount : undefined,
      onClick: () => onNavigate('saved'),
    },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#fbf9f5]/95 dark:bg-[#111110]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 no-print"
      aria-label="التنقل السريع"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                item.active
                  ? 'text-stone-900 dark:text-stone-50'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 inset-x-5 h-[2px] bg-accent" />
              )}
              <span className="relative">
                <Icon className={`w-5 h-5 ${item.active ? 'text-accent' : ''}`} />
                {item.badge !== undefined && (
                  <span
                    className={`absolute -top-1.5 -left-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center tabular-nums ${
                      item.id === 'notifications'
                        ? 'bg-accent text-white'
                        : 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                    }`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
