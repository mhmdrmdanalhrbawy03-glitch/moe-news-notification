import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  Pencil,
  Phone,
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
  { id: 'explore', label: 'الأقسام' },
  { id: 'notifications', label: 'الإشعارات' },
  { id: 'saved', label: 'المحفوظات' },
  { id: 'contact', label: 'تواصل معنا' },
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
  const { user, profileMeta, authReady, isAdmin, isSigningIn, openAuthModal, updateReaderProfile, logout } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Edit profile modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const shownName = profileMeta?.displayName || user?.displayName || 'حسابي';
  const shownContact = profileMeta?.phone || profileMeta?.email || user?.email || '';

  const visibleNav = isAdmin
    ? [...NAV_ITEMS, { id: 'admin' as AppPage, label: 'لوحة المالك' }]
    : NAV_ITEMS;

  const openEditProfile = () => {
    setEditName(profileMeta?.displayName || user?.displayName || '');
    setEditPhone(profileMeta?.phone || '');
    setProfileMsg(null);
    setAccountOpen(false);
    setEditOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await updateReaderProfile(editName, editPhone);
      setProfileMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setTimeout(() => setEditOpen(false), 900);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#fbf9f5]/95 dark:bg-[#111110]/95 backdrop-blur-md text-stone-900 dark:text-stone-100 border-b border-stone-200 dark:border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Clean Broadsheet Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="w-8 h-8 rounded bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 flex items-center justify-center shrink-0 group-hover:bg-accent group-hover:text-white transition-colors">
              <Newspaper className="w-4 h-4" />
            </span>
            <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50 group-hover:text-accent transition-colors">
              {portalTitle}
            </span>
          </button>

          {/* Zone 2: Concise single-line nav links with editorial underline */}
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-semibold">
            {visibleNav.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'text-stone-900 dark:text-stone-50 font-extrabold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'notifications' && unreadNotifCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[14px] h-[2px] bg-accent" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Minimal Quick Actions + Auth */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={onOpenSearch}
              className="h-9 w-9 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-900 dark:hover:border-stone-300 hover:text-stone-900 dark:hover:text-stone-50 transition-colors cursor-pointer shrink-0"
              title="بحث سريع (Ctrl+K)"
              aria-label="بحث سريع"
            >
              <Search className="w-4 h-4" />
              <span className="hidden xl:inline text-xs font-semibold">بحث</span>
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-900 dark:hover:border-stone-300 transition-colors cursor-pointer shrink-0"
              aria-label={dark ? 'الوضع النهاري' : 'الوضع الليلي'}
              title={dark ? 'الوضع النهاري' : 'الوضع الليلي'}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {!user && !authReady && profileMeta ? (
              <div
                className="inline-flex items-center gap-2 px-2.5 sm:px-3 h-9 text-sm font-bold text-stone-600 dark:text-stone-300 border border-stone-300 dark:border-stone-700 rounded-md whitespace-nowrap shrink-0 opacity-85"
                aria-label="جاري استعادة حسابك"
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span className="max-w-[96px] truncate hidden sm:inline">
                  {profileMeta.displayName.split(' ')[0]}
                </span>
              </div>
            ) : !user ? (
              <button
                type="button"
                onClick={openAuthModal}
                disabled={isSigningIn}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-bold text-white bg-accent rounded-md hover:bg-accent-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{isSigningIn ? 'جاري الدخول...' : 'دخول'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 px-2.5 h-9 text-xs font-bold text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-md hover:border-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  <UserIcon className="w-4 h-4 shrink-0" />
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
              className="lg:hidden h-9 w-9 rounded-md border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 flex items-center justify-center cursor-pointer"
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
                    onClick={openEditProfile}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                  >
                    <Pencil className="w-4 h-4 text-slate-500" />
                    تعديل بيانات حسابي
                  </button>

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
          <div className="lg:hidden border-t border-stone-200 dark:border-stone-800 bg-[#fbf9f5] dark:bg-[#161514] px-4 py-3 space-y-1">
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
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-sm font-bold cursor-pointer ${
                    active
                      ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'notifications' && unreadNotifCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-accent text-white text-[11px] tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
              );
            })}
            <div className="pt-2 mt-2 border-t border-stone-200 dark:border-stone-800 flex flex-wrap gap-x-4 gap-y-2 px-2 text-xs font-semibold text-stone-600 dark:text-stone-400">
              <button type="button" onClick={() => { setMobileOpen(false); onNavigate('about'); }} className="hover:text-accent cursor-pointer">من نحن</button>
              <button type="button" onClick={() => { setMobileOpen(false); onNavigate('developer'); }} className="hover:text-accent cursor-pointer">عن المطور</button>
              <button type="button" onClick={() => { setMobileOpen(false); onNavigate('privacy'); }} className="hover:text-accent cursor-pointer">الخصوصية</button>
              <button type="button" onClick={() => { setMobileOpen(false); onNavigate('terms'); }} className="hover:text-accent cursor-pointer">سياسة الاستخدام</button>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenQuickPublish();
                }}
                className="w-full flex items-center justify-center gap-2 mt-2 px-3.5 py-2.5 rounded-md bg-accent text-white text-sm font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                نشر خبر جديد
              </button>
            )}
          </div>
        )}
      </header>

      {/* Inline Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-navy text-white px-5 py-4 border-b-2 border-accent flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold inline-flex items-center gap-2">
                <Pencil className="w-4 h-4 text-gold" />
                تعديل بيانات حسابي
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
              {profileMsg && (
                <div
                  className={`p-3 rounded-lg border text-xs font-bold flex items-center gap-2 ${
                    profileMsg.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-accent'
                  }`}
                >
                  {profileMsg.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{profileMsg.text}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-navy dark:text-slate-200 block">الاسم الكامل</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="اكتب اسمك"
                    className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 text-sm text-navy dark:text-white focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-navy dark:text-slate-200 block">
                  رقم الهاتف المصري <span className="text-slate-400 font-normal">(اختياري)</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    dir="ltr"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 text-sm text-navy dark:text-white focus:outline-none focus:border-accent text-right"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex-1 h-10 rounded-lg bg-accent hover:bg-accent-dark text-white text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {savingProfile ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
