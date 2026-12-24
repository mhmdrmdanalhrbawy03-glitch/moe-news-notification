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
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-navy/95 backdrop-blur-md border-t border-white/10 text-slate-300 shadow-2xl no-print"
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
                item.active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 inset-x-4 h-[2.5px] rounded-b bg-accent" />
              )}
              <span className="relative">
                <Icon className={`w-5 h-5 ${item.active ? 'text-gold' : ''}`} />
                {item.badge !== undefined && (
                  <span
                    className={`absolute -top-1.5 -left-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center tabular-nums ${
                      item.id === 'notifications' ? 'bg-accent text-white' : 'bg-gold text-navy'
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
