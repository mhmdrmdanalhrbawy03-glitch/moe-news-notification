import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Newspaper,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type AuthTab = 'phone' | 'email' | 'google';

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    isSigningIn,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signInWithPhone,
    signInQuickReader,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('phone');
  const [mode, setMode] = useState<'register' | 'login'>('register');

  // Form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (!authModalOpen) return null;

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setPassword('');
    setShowPassword(false);
    setResetFeedback(null);
    clearAuthError();
  };

  const switchMode = (next: 'register' | 'login') => {
    setMode(next);
    setPassword('');
    setResetFeedback(null);
    clearAuthError();
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login' || password.trim().length > 0) {
      await signInWithPhone(name, phone, password, mode);
    } else {
      // Allow frictionless Name + Phone quick login for readers
      await signInQuickReader(name, phone);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);
    if (mode === 'register') {
      await signUpWithEmail(name, email, password);
    } else {
      await signInWithEmail(email, password);
    }
  };

  const handleForgotPassword = async () => {
    clearAuthError();
    setResetting(true);
    setResetFeedback(null);
    try {
      const res = await sendPasswordReset(email);
      setResetFeedback(res);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={closeAuthModal}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-navy text-white px-6 py-5 border-b-[3px] border-accent flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="w-7 h-7 rounded bg-accent flex items-center justify-center">
                <Newspaper className="w-4 h-4" />
              </span>
              <h2 className="font-display text-lg font-extrabold">تسجيل الدخول إلى أخبار التعليم</h2>
            </div>
            <p className="text-xs text-slate-300">
              اختر الطريقة الأنسب لك لحفظ الأخبار والتعليق والمزامنة عبر أجهزتك
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Method Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-bold">
          {[
            { id: 'phone' as AuthTab, label: 'الاسم والهاتف', icon: Phone },
            { id: 'email' as AuthTab, label: 'البريد الإلكتروني', icon: Mail },
            { id: 'google' as AuthTab, label: 'Google', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-accent text-accent bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-navy dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-4">
          {authError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-bold text-accent leading-relaxed">
              {authError}
            </div>
          )}

          {resetFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs font-bold leading-relaxed flex items-start gap-2 ${
                resetFeedback.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-accent'
              }`}
            >
              {resetFeedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{resetFeedback.message}</span>
            </div>
          )}

          {/* Tab 1: Name & Phone */}
          {tab === 'phone' && (
            <form onSubmit={handlePhoneSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-1.5 rounded-md cursor-pointer transition-colors ${
                    mode === 'register'
                      ? 'bg-navy text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  دخول / حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-1.5 rounded-md cursor-pointer transition-colors ${
                    mode === 'login'
                      ? 'bg-navy text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  لديّ كلمة مرور
                </button>
              </div>

              {mode === 'register' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 block">الاسم الكامل</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: أحمد محمد"
                      className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 text-sm text-navy dark:text-white focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-navy dark:text-slate-200 block">رقم الهاتف المصري</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 text-sm text-navy dark:text-white focus:outline-none focus:border-accent text-right"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-navy dark:text-slate-200 block">
                  كلمة المرور {mode === 'register' && <span className="text-slate-400 font-normal">(اختياري للدخول السريع)</span>}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={mode === 'login'}
                    minLength={mode === 'login' ? 6 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 أحرف أو أرقام على الأقل"
                    className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-10 text-sm text-navy dark:text-white focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-navy dark:hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full h-11 rounded-lg bg-accent hover:bg-accent-dark text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {isSigningIn
                  ? 'جاري تسجيل الدخول...'
                  : mode === 'login'
                  ? 'تسجيل الدخول برقم الهاتف'
                  : password.trim().length > 0
                  ? 'إنشاء حساب برقم الهاتف'
                  : 'دخول فوري بالاسم والهاتف'}
              </button>
            </form>
          )}

          {/* Tab 2: Email & Password */}
          {tab === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-1.5 rounded-md cursor-pointer transition-colors ${
                    mode === 'register'
                      ? 'bg-navy text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-1.5 rounded-md cursor-pointer transition-colors ${
                    mode === 'login'
                      ? 'bg-navy text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  تسجيل الدخول
                </button>
              </div>

              {mode === 'register' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 block">الاسم الكامل</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: سارة محمود"
                      className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 text-sm text-navy dark:text-white focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-navy dark:text-slate-200 block">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-3 text-sm text-navy dark:text-white focus:outline-none focus:border-accent text-right"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 block">كلمة المرور</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      disabled={resetting}
                      onClick={handleForgotPassword}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>{resetting ? 'جاري الإرسال...' : 'نسيت كلمة المرور؟'}</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 أحرف على الأقل"
                    className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pr-9 pl-10 text-sm text-navy dark:text-white focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-navy dark:hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full h-11 rounded-lg bg-navy hover:bg-navy-light text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {isSigningIn
                  ? 'جاري التنفيذ...'
                  : mode === 'register'
                  ? 'إنشاء الحساب والدخول'
                  : 'تسجيل الدخول'}
              </button>
            </form>
          )}

          {/* Tab 3: Google Sign-In */}
          {tab === 'google' && (
            <div className="space-y-4 text-center py-2">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                الدخول بحساب Google يمنحك مزامنة فورية على جميع أجهزتك، وهو المطلوب للدخول إلى لوحة تحكم المالك والمشرفين.
              </p>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={signInWithGoogle}
                className="w-full h-11 rounded-lg bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 hover:border-accent text-navy dark:text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-accent" />
                <span>{isSigningIn ? 'جاري الاتصال بـ Google...' : 'المتابعة باستخدام Google'}</span>
              </button>
              <p className="text-[11px] text-slate-400">
                لو واجهتك مشكلة في نافذة Google، استخدم تبويب «الاسم والهاتف» أو «البريد الإلكتروني».
              </p>
            </div>
          )}

          {/* Persistence reassurance */}
          <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>يتم حفظ تسجيل دخولك تلقائياً على هذا الجهاز</span>
          </p>
        </div>
      </div>
    </div>
  );
}
