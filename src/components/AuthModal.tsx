import { useState } from 'react';
import { ExternalLink, Eye, EyeOff, LogIn, Mail, UserPlus, X, Zap } from 'lucide-react';
import { FIREBASE_PROVIDERS_URL } from '../lib/firebase';

type AuthMode = 'register' | 'login' | 'quick';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface Props {
  open: boolean;
  busy: boolean;
  error: string | null;
  errorCode?: string | null;
  onClose: () => void;
  onClearError: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailRegister: (displayName: string, email: string, password: string) => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onQuickSignIn: (displayName: string) => Promise<void>;
}

export function AuthModal({
  open,
  busy,
  error,
  errorCode,
  onClose,
  onClearError,
  onGoogleSignIn,
  onEmailRegister,
  onEmailLogin,
  onQuickSignIn,
}: Props) {
  const [mode, setMode] = useState<AuthMode>('register');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError('');
    onClearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearError();

    if (mode === 'quick') {
      const cleanName = displayName.trim();
      if (cleanName.length < 2 || cleanName.length > 40) {
        setLocalError('Ism 2 dan 40 tagacha belgi bo‘lishi kerak.');
        return;
      }
      await onQuickSignIn(cleanName);
      return;
    }

    const cleanEmail = email.trim();
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 160) {
      setLocalError('To‘g‘ri email manzilini kiriting (masalan: ism@gmail.com).');
      return;
    }
    if (password.length < 6) {
      setLocalError('Parol kamida 6 ta belgi bo‘lishi kerak.');
      return;
    }

    if (mode === 'register') {
      const cleanName = displayName.trim();
      if (cleanName.length < 2 || cleanName.length > 40) {
        setLocalError('Ism 2 dan 40 tagacha belgi bo‘lishi kerak.');
        return;
      }
      await onEmailRegister(cleanName, cleanEmail, password);
      return;
    }

    await onEmailLogin(cleanEmail, password);
  };

  const shownError = localError || error;
  const showEnableHint =
    errorCode === 'auth/operation-not-allowed' ||
    Boolean(shownError && shownError.includes('Firebase Console'));

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              BloxForge’ga kirish
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              O‘yin yuklash, do‘stlar, jonli chat va bildirishnomalar uchun global akkount.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setLocalError('');
            onClearError();
            void onGoogleSignIn();
          }}
          className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold text-slate-800 dark:text-white transition-colors disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.24 1.25-.95 2.3-2.02 3.01l3.27 2.54c1.9-1.75 3-4.33 3-7.4 0-.71-.06-1.4-.18-2.05H12z"
            />
            <path
              fill="#34A853"
              d="M12 22c2.7 0 4.96-.9 6.62-2.44l-3.27-2.54c-.9.6-2.05.96-3.35.96-2.57 0-4.75-1.74-5.53-4.07H3.1v2.62C4.75 19.8 8.11 22 12 22z"
            />
            <path
              fill="#4A90D9"
              d="M6.47 13.91a5.9 5.9 0 0 1 0-3.82V7.47H3.1a9.99 9.99 0 0 0 0 9.06l3.37-2.62z"
            />
            <path
              fill="#FBBC05"
              d="M12 6.02c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 3.02 14.7 2 12 2 8.11 2 4.75 4.2 3.1 7.47l3.37 2.62C7.25 7.76 9.43 6.02 12 6.02z"
            />
          </svg>
          Google orqali kirish
        </button>

        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-400">
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
          yoki
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg transition-colors ${
              mode === 'register'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Yangi
          </button>
          <button
            type="button"
            onClick={() => switchMode('quick')}
            className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg transition-colors ${
              mode === 'quick'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Tezkor
          </button>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg transition-colors ${
              mode === 'login'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Kirish
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          {(mode === 'register' || mode === 'quick') && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {mode === 'quick' ? 'Ismingiz (parolsiz kirish)' : 'Ko‘rinadigan ism'}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={40}
                placeholder="Masalan: Jasur Karimov"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
              />
            </div>
          )}

          {mode === 'quick' && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Parolsiz, faqat ism bilan real global akkount ochiladi — chat, do‘stlar, o‘yinlar va bildirishnomalar to‘liq ishlaydi.
            </p>
          )}

          {(mode === 'register' || mode === 'login') && (
            <>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={160}
                  autoComplete="email"
                  placeholder="ism@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Parol (kamida 6 ta belgi)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    placeholder="••••••"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          {shownError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 space-y-1.5">
              <p>{shownError}</p>
              {showEnableHint && (
                <a
                  href={FIREBASE_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline text-rose-800 dark:text-rose-200"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Firebase Console → Sign-in method
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {busy
              ? 'Kuting...'
              : mode === 'register'
              ? 'Yangi akkount ochish'
              : mode === 'quick'
              ? 'Tezkor kirish'
              : 'Email bilan kirish'}
          </button>
        </form>

        <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed text-center">
          Parollar bazaga yoki brauzerga ochiq holda saqlanmaydi — faqat Firebase Auth orqali tekshiriladi.
        </p>
      </div>
    </div>
  );
}
