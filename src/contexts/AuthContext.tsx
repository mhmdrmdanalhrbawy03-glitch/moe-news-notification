import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, ensureAuthPersistence, googleProvider } from '../lib/firebase';
import { logInteractionEvent } from '../services/analyticsService';
import { isBootstrapAdminEmail, SCHEMA_LIMITS, StaffRole, UserRole } from '../types';

const LOCAL_PROFILE_KEY = 'moe-news-reader-profile';

export interface LocalProfileMeta {
  uid?: string;
  displayName: string;
  phone: string;
  email: string;
  authMethod?: 'google' | 'phone' | 'email' | 'quick';
}

interface AuthContextValue {
  user: User | null;
  profileMeta: LocalProfileMeta | null;
  authReady: boolean;
  isAdmin: boolean;
  userRole: UserRole;
  isSigningIn: boolean;
  authError: string | null;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  signInWithPhone: (name: string, phone: string, password: string, mode: 'login' | 'register') => Promise<boolean>;
  signInQuickReader: (name: string, phone: string) => Promise<boolean>;
  updateReaderProfile: (name: string, phone: string) => Promise<{ ok: boolean; message: string }>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Converts Arabic-Indic (٠-٩) and Persian (۰-۹) digits to Latin (0-9) and normalizes Egypt prefix. */
export function normalizePhoneDigits(raw: string): string {
  const latin = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  return latin.replace(/\D+/g, '').replace(/^0020/, '0').replace(/^20(?=1)/, '0');
}

function phoneToEmailAlias(phoneDigits: string): string {
  return `tel.${phoneDigits}@moe-news.app`;
}

function saveLocalProfile(meta: LocalProfileMeta): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalProfile(expectedUid?: string): LocalProfileMeta | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalProfileMeta;
    if (!parsed?.displayName) return null;
    if (expectedUid && parsed.uid && parsed.uid !== expectedUid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function mapFirebaseAuthError(err: unknown): string {
  const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : '';
  const combined = `${code} ${msg}`.toLowerCase();

  if (combined.includes('popup-closed-by-user') || combined.includes('cancelled-popup-request')) {
    return '';
  }
  if (combined.includes('popup-blocked')) {
    return 'المتصفح منع نافذة Google المنبثقة. اسمح بالنوافذ المنبثقة أو استخدم الدخول بالاسم ورقم الهاتف.';
  }
  if (combined.includes('unauthorized-domain')) {
    return 'هذا النطاق غير مضاف في إعدادات Firebase Authentication → Authorized domains. أضفه أو استخدم الاسم ورقم الهاتف.';
  }
  if (combined.includes('invalid-credential') || combined.includes('wrong-password') || combined.includes('user-not-found')) {
    return 'بيانات الدخول غير صحيحة. تأكد من الرقم/البريد وكلمة المرور أو أنشئ حساباً جديداً.';
  }
  if (combined.includes('email-already-in-use')) {
    return 'هذا الرقم أو البريد مسجّل بالفعل — اختر «تسجيل الدخول» بدلاً من «حساب جديد».';
  }
  if (combined.includes('weak-password')) {
    return 'كلمة المرور ضعيفة جداً (يجب أن تكون 6 أحرف أو أرقام على الأقل).';
  }
  if (combined.includes('invalid-email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  if (combined.includes('operation-not-allowed')) {
    return 'طريقة الدخول هذه غير مفعّلة حالياً في Firebase Console (Authentication → Sign-in method).';
  }
  if (combined.includes('too-many-requests')) {
    return 'تمت محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مرة أخرى.';
  }
  if (combined.includes('network-request-failed')) {
    return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
  }
  return 'تعذر إتمام تسجيل الدخول. جرّب طريقة أخرى أو حاول مرة أخرى.';
}

async function syncUserProfile(
  currentUser: User,
  extra?: Partial<LocalProfileMeta>,
): Promise<LocalProfileMeta> {
  const cached = readLocalProfile(currentUser.uid);

  // Pull existing Firestore profile when local cache is absent so phone/name are never overwritten with ''
  let remote: Partial<LocalProfileMeta> = {};
  if (!extra?.phone || !extra?.displayName) {
    try {
      const snap = await getDoc(doc(db, 'users', currentUser.uid));
      if (snap.exists()) {
        const d = snap.data();
        remote = {
          displayName: typeof d.displayName === 'string' ? d.displayName : undefined,
          phone: typeof d.phone === 'string' ? d.phone : undefined,
          email: typeof d.email === 'string' ? d.email : undefined,
          authMethod:
            d.authMethod === 'google' || d.authMethod === 'phone' || d.authMethod === 'email' || d.authMethod === 'quick'
              ? d.authMethod
              : undefined,
        };
      }
    } catch {
      // Non-fatal if offline or first sign-in
    }
  }

  const displayName = (
    extra?.displayName ||
    remote.displayName ||
    currentUser.displayName ||
    cached?.displayName ||
    'قارئ'
  )
    .trim()
    .slice(0, SCHEMA_LIMITS.displayNameMax);

  const rawEmail = extra?.email ?? remote.email ?? currentUser.email ?? cached?.email ?? '';
  const email = rawEmail.endsWith('@moe-news.app') ? '' : rawEmail.slice(0, SCHEMA_LIMITS.emailMax);
  const phone = (extra?.phone ?? remote.phone ?? cached?.phone ?? '').trim().slice(0, 24);
  const detectedMethod: 'google' | 'phone' | 'email' | 'quick' =
    extra?.authMethod ||
    remote.authMethod ||
    cached?.authMethod ||
    (currentUser.isAnonymous
      ? 'quick'
      : rawEmail.endsWith('@moe-news.app')
      ? 'phone'
      : currentUser.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : 'email');

  const meta: LocalProfileMeta = {
    uid: currentUser.uid,
    displayName,
    phone,
    email,
    authMethod: detectedMethod,
  };
  saveLocalProfile(meta);

  try {
    await setDoc(
      doc(db, 'users', currentUser.uid),
      {
        uid: currentUser.uid,
        displayName,
        email,
        phone,
        authMethod: detectedMethod,
        photoURL: (currentUser.photoURL || '').slice(0, SCHEMA_LIMITS.photoUrlMax),
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    console.warn('Profile sync warning:', err);
  }
  return meta;
}

async function resolveUserRole(currentUser: User): Promise<UserRole> {
  if (!currentUser.emailVerified) return 'reader';
  if (isBootstrapAdminEmail(currentUser.email)) return 'owner';
  try {
    const snap = await getDoc(doc(db, 'admins', currentUser.uid));
    if (!snap.exists()) return 'reader';
    const rawRole = snap.data().role as StaffRole | undefined;
    if (rawRole === 'editor' || rawRole === 'moderator' || rawRole === 'admin') {
      return rawRole;
    }
    return 'admin';
  } catch {
    return 'reader';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profileMeta, setProfileMeta] = useState<LocalProfileMeta | null>(() => readLocalProfile());
  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('reader');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const isAdmin = userRole !== 'reader';

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    void ensureAuthPersistence().finally(() => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        if (nextUser) {
          const meta = await syncUserProfile(nextUser);
          if (!active) return;
          setProfileMeta(meta);
          const role = await resolveUserRole(nextUser);
          if (!active) return;
          setUserRole(role);
        } else {
          setUserRole('reader');
          setProfileMeta(null);
          try {
            localStorage.removeItem(LOCAL_PROFILE_KEY);
          } catch {
            // Ignore
          }
        }
        setAuthReady(true);
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const openAuthModal = useCallback(() => {
    setAuthError(null);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await ensureAuthPersistence();
      const cred = await signInWithPopup(auth, googleProvider);
      const meta = await syncUserProfile(cred.user, {
        displayName: cred.user.displayName || 'قارئ',
        email: cred.user.email || '',
        authMethod: 'google',
      });
      setProfileMeta(meta);
      void logInteractionEvent({ type: 'login', detail: 'دخول بحساب Google' });
      setAuthModalOpen(false);
      return true;
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      if (friendly) setAuthError(friendly);
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await ensureAuthPersistence();
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const meta = await syncUserProfile(cred.user, { email: email.trim(), authMethod: 'email' });
      setProfileMeta(meta);
      void logInteractionEvent({ type: 'login', detail: 'دخول بالبريد الإلكتروني' });
      setAuthModalOpen(false);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err) || 'تعذر تسجيل الدخول.');
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      setIsSigningIn(true);
      try {
        const cleanName = name.trim();
        if (cleanName.length < 2) {
          setAuthError('اكتب اسمك الكامل (حرفين على الأقل).');
          return false;
        }
        await ensureAuthPersistence();
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        const meta = await syncUserProfile(cred.user, {
          displayName: cleanName,
          email: email.trim(),
          authMethod: 'email',
        });
        setProfileMeta(meta);
        void logInteractionEvent({ type: 'login', detail: 'تسجيل حساب جديد بالبريد' });
        setAuthModalOpen(false);
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err) || 'تعذر إنشاء الحساب.');
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<{ ok: boolean; message: string }> => {
    const clean = email.trim();
    if (!clean || !clean.includes('@')) {
      return { ok: false, message: 'اكتب بريدك الإلكتروني أولاً ثم اضغط استعادة كلمة المرور.' };
    }
    try {
      await sendPasswordResetEmail(auth, clean);
      return { ok: true, message: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.' };
    } catch (err) {
      return { ok: false, message: mapFirebaseAuthError(err) || 'تعذر إرسال رابط الاستعادة.' };
    }
  }, []);

  const signInQuickReader = useCallback(async (name: string, phone: string): Promise<boolean> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const cleanName = name.trim();
      const digits = normalizePhoneDigits(phone);
      if (cleanName.length < 2) {
        setAuthError('من فضلك أدخل اسمك (حرفين على الأقل).');
        return false;
      }
      if (digits.length < 10 || digits.length > 15) {
        setAuthError('من فضلك أدخل رقم هاتف مصري صحيح (مثال: 01012345678).');
        return false;
      }
      await ensureAuthPersistence();
      const cred = await signInAnonymously(auth);
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
      const meta = await syncUserProfile(cred.user, {
        displayName: cleanName,
        phone: digits,
        email: '',
        authMethod: 'quick',
      });
      setProfileMeta(meta);
      void logInteractionEvent({ type: 'login', detail: 'دخول سريع بالاسم والهاتف' });
      setAuthModalOpen(false);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err) || 'تعذر تسجيل الدخول بالاسم ورقم الهاتف.');
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signInWithPhone = useCallback(
    async (
      name: string,
      phone: string,
      password: string,
      mode: 'login' | 'register',
    ): Promise<boolean> => {
      setAuthError(null);
      setIsSigningIn(true);
      try {
        const digits = normalizePhoneDigits(phone);
        if (digits.length < 10 || digits.length > 15) {
          setAuthError('من فضلك أدخل رقم هاتف مصري صحيح (مثال: 01012345678).');
          return false;
        }
        await ensureAuthPersistence();
        const aliasEmail = phoneToEmailAlias(digits);
        if (mode === 'register') {
          const cleanName = name.trim();
          if (cleanName.length < 2) {
            setAuthError('من فضلك أدخل اسمك الكامل.');
            return false;
          }
          if (password.length < 6) {
            setAuthError('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل.');
            return false;
          }
          const cred = await createUserWithEmailAndPassword(auth, aliasEmail, password);
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
          const meta = await syncUserProfile(cred.user, {
            displayName: cleanName,
            phone: digits,
            email: '',
            authMethod: 'phone',
          });
          setProfileMeta(meta);
          void logInteractionEvent({ type: 'login', detail: 'تسجيل حساب جديد برقم الهاتف' });
          setAuthModalOpen(false);
          return true;
        } else {
          const cred = await signInWithEmailAndPassword(auth, aliasEmail, password);
          const meta = await syncUserProfile(cred.user, {
            displayName: name.trim() || undefined,
            phone: digits,
            email: '',
            authMethod: 'phone',
          });
          setProfileMeta(meta);
          void logInteractionEvent({ type: 'login', detail: 'دخول برقم الهاتف وكلمة المرور' });
          setAuthModalOpen(false);
          return true;
        }
      } catch (err) {
        const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
        if (code.includes('operation-not-allowed') && mode === 'register') {
          return await signInQuickReader(name, phone);
        }
        setAuthError(mapFirebaseAuthError(err) || 'تعذر تسجيل الدخول برقم الهاتف.');
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [signInQuickReader],
  );

  const updateReaderProfile = useCallback(
    async (name: string, phone: string): Promise<{ ok: boolean; message: string }> => {
      if (!auth.currentUser) {
        return { ok: false, message: 'سجّل الدخول أولاً لتعديل بياناتك.' };
      }
      const cleanName = name.trim();
      const digits = phone.trim() ? normalizePhoneDigits(phone) : '';
      if (cleanName.length < 2) {
        return { ok: false, message: 'اكتب اسماً صحيحاً (حرفين على الأقل).' };
      }
      if (digits && (digits.length < 10 || digits.length > 15)) {
        return { ok: false, message: 'تأكد من صحة رقم الهاتف المصري (مثال: 01012345678).' };
      }
      try {
        await updateProfile(auth.currentUser, { displayName: cleanName }).catch(() => {});
        const meta = await syncUserProfile(auth.currentUser, {
          displayName: cleanName,
          phone: digits,
        });
        setProfileMeta(meta);
        return { ok: true, message: 'تم حفظ بيانات حسابك بنجاح.' };
      } catch {
        return { ok: false, message: 'تعذر تحديث البيانات حالياً.' };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setProfileMeta(null);
      localStorage.removeItem(LOCAL_PROFILE_KEY);
    } catch {
      setAuthError('حدث خطأ أثناء تسجيل الخروج.');
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profileMeta,
        authReady,
        isAdmin,
        userRole,
        isSigningIn,
        authError,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        signInWithPhone,
        signInQuickReader,
        updateReaderProfile,
        logout,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
