import { useState } from 'react';
import { Bookmark, LogOut, Menu, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const PRIMARY_NAV = [
  { id: 'all', label: 'الرئيسية' },
  { id: 'امتحانات', label: 'امتحانات' },
  { id: 'البكالوريا والثانوية', label: 'الثانوية' },
  { id: 'المعلمون والوظائف', label: 'المعلمون' },
  { id: 'قرارات وبيانات', label: 'قرارات' },
];

interface HeaderProps {
  portalTitle: string;
  activeCategory: string;
  bookmarkCount: number;
  onSelectCategory: (cat: string) => void;
  onOpenBookmarks: () => void;
  onOpenAdmin: () => void;
}

export function Header({
  portalTitle,
  activeCategory,
  bookmarkCount,
  onSelectCategory,
  onOpenBookmarks,
  onOpenAdmin,
}: HeaderProps) {
  const { user, isAdmin, isSigningIn, signInWithGoogle, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-accent transition-colors"
        >
          {portalTitle}
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
          {PRIMARY_NAV.map((item) => {
            const isActive = activeCategory === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCategory(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'text-accent font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[20px] h-[3px] bg-accent rounded-t-sm" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="relative flex items-center shrink-0">
          {!user ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={isSigningIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-accent rounded-xl hover:bg-accent-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <UserIcon className="w-4 h-4 shrink-0" />
              <span>{isSigningIn ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-expanded={menuOpen}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'حسابي'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <UserIcon className="w-4 h-4 text-slate-500 shrink-0" />
              )}
              <span className="max-w-[100px] truncate">{user.displayName?.split(' ')[0] || 'حسابي'}</span>
              {menuOpen ? (
                <X className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <Menu className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>
          )}

          {user && menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute left-0 top-12 z-50 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 text-right">
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 mb-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {user.displayName || 'مستخدم'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                    {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenBookmarks();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-slate-500" />
                    الأخبار المحفوظة
                  </span>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">{bookmarkCount}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAdmin();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-bold text-accent hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    لوحة التحكم والإدارة
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  تسجيل الخروج
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
