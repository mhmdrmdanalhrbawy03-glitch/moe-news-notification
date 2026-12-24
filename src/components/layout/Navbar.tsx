import { useState } from 'react';
import {
  Bell,
  Bookmark,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AppPage } from '../../lib/categoryMeta';

interface NavbarProps {
  portalTitle: string;
  activePage: AppPage;
  bookmarkCount: number;
  unreadNotifCount: number;
  dark: boolean;
  onToggleDark: () => void;
  onOpenSearch: () => void;
  onNavigate: (page: AppPage, category?: string) => void;
  onOpenQuickPublish: () => void;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string }> = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'explore', label: 'الأقسام والأرشيف' },
  { id: 'notifications', label: 'الإشعارات' },
  { id: 'saved', label: 'المحفوظات' },
];

export function Navbar({
  portalTitle,
  activePage,
  bookmarkCount,
  unreadNotifCount,
  dark,
  onToggleDark,
  onOpenSearch,
  onNavigate,
  onOpenQuickPublish,
}: NavbarProps) {
  const { user, profileMeta, isAdmin, isSigningIn, openAuthModal, logout } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const shownName = profileMeta?.displayName || user?.displayName || 'حسابي';
  const shownContact = profileMeta?.phone || profileMeta?.email || user?.email || '';

  const visibleNav = isAdmin
    ? [...NAV_ITEMS, { id: 'admin' as AppPage, label: 'لوحة المالك' }]
    : NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 bg-navy text-white border-b border-white/10 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <span className="w-8 h-8 rounded-md bg-accent text-white flex items-center justify-center shrink-0">
            <Newspaper className="w-4 h-4" />
          </span>
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white group-hover:text-red-200 transition-colors">
            {portalTitle}
          </span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold">
          {visibleNav.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  active ? 'text-white font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'notifications' && unreadNotifCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[12px] h-[3px] bg-accent" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick Actions + Primary Auth */}
        <div className="flex items-center gap-2 shrink-0 relative">
          <button
            type="button"
            onClick={onOpenSearch}
            className="h-9 w-9 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-light border border-white/15 text-slate-200 hover:text-white hover:border-gold transition-colors cursor-pointer shrink-0"
            title="بحث سريع (Ctrl+K)"
            aria-label="بحث سريع"
          >
            <Search className="w-4 h-4" />
            <span className="hidden xl:inline text-xs font-semibold">بحث</span>
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-navy-light border border-white/15 text-slate-200 hover:text-gold hover:border-gold transition-colors cursor-pointer shrink-0"
            aria-label={dark ? 'الوضع النهاري' : 'الوضع الليلي'}
            title={dark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {!user ? (
            <button
              type="button"
              onClick={openAuthModal}
              disabled={isSigningIn}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 h-9 text-xs sm:text-sm font-bold text-white bg-accent rounded-lg hover:bg-accent-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <UserIcon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isSigningIn ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAccountOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 h-9 text-sm font-bold text-white bg-navy-light border border-white/15 rounded-lg hover:border-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-expanded={accountOpen}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={shownName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <UserIcon className="w-4 h-4 text-gold shrink-0" />
              )}
              <span className="max-w-[96px] truncate hidden sm:inline">
                {shownName.split(' ')[0]}
              </span>
            </button>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden h-9 w-9 rounded-lg bg-navy-light border border-white/15 text-white flex items-center justify-center cursor-pointer"
            aria-label="القائمة"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Desktop Account Dropdown */}
          {user && accountOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setAccountOpen(false)} aria-hidden="true" />
              <div className="absolute left-0 top-12 z-50 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-2 text-right text-slate-900 dark:text-white">
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 mb-1">
                  <p className="text-sm font-bold truncate">{shownName}</p>
                  {shownContact && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                      {shownContact}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onNavigate('saved');
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-slate-500" />
                    المحفوظات
                  </span>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">{bookmarkCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onNavigate('notifications');
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bell className="w-4 h-4 text-slate-500" />
                    الإشعارات
                  </span>
                  {unreadNotifCount > 0 && (
                    <span className="text-xs font-bold text-accent tabular-nums">{unreadNotifCount}</span>
                  )}
                </button>

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenQuickPublish();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-bold text-accent hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      نشر خبر سريع
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onNavigate('admin');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-accent" />
                      لوحة المالك والإحصائيات
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  تسجيل الخروج
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-navy-light px-4 py-3 space-y-1">
          {visibleNav.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate(item.id);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-bold cursor-pointer ${
                  active ? 'bg-accent text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'notifications' && unreadNotifCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white text-navy text-[11px] tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenQuickPublish();
              }}
              className="w-full flex items-center justify-center gap-2 mt-2 px-3.5 py-2.5 rounded-lg bg-accent text-white text-sm font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              نشر خبر جديد
            </button>
          )}
        </div>
      )}
    </header>
  );
}
