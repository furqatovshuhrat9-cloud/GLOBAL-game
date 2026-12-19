import { useState } from 'react';
import { LogIn, UserPlus, X, Zap } from 'lucide-react';

type AuthMode = 'quick' | 'register' | 'login';

interface Props {
  open: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onClearError: () => void;
  onQuickSignIn: (displayName: string) => Promise<void>;
  onRegister: (displayName: string, username: string, email: string, password: string) => Promise<void>;
  onLogin: (identifier: string, password: string) => Promise<void>;
}

export function AuthModal({
  open,
  busy,
  error,
  onClose,
  onClearError,
  onQuickSignIn,
  onRegister,
  onLogin,
}: Props) {
  const [mode, setMode] = useState<AuthMode>('quick');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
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
      if (cleanName.length < 2) {
        setLocalError('Ism yoki nik kamida 2 ta belgi bo‘lsin.');
        return;
      }
      await onQuickSignIn(cleanName.slice(0, 40));
      return;
    }

    if (mode === 'register') {
      const cleanName = displayName.trim();
      if (cleanName.length < 2) {
        setLocalError('Ism kamida 2 ta belgi bo‘lsin.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Parol kamida 6 ta belgi bo‘lsin.');
        return;
      }
      await onRegister(
        cleanName.slice(0, 40),
        username.trim().slice(0, 24),
        email.trim().slice(0, 160),
        password
      );
      return;
    }

    if (!identifier.trim() || !password) {
      setLocalError('Login (yoki email) va parolni kiriting.');
      return;
    }
    await onLogin(identifier.trim(), password);
  };

  const shownError = localError || error;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              BloxForge’ga kirish
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              O‘yin yuklash, sotib olish, do‘stlar va jonli chat uchun global akkount.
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

        {/* Mode Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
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

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'quick' && (
            <>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Ismingiz (nik)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  placeholder="Masalan: Jasur"
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Parolsiz va Google’siz bir bosishda global akkount ochiladi — chat, do‘stlar va o‘yinlar darhol ishlaydi.
              </p>
            </>
          )}

          {mode === 'register' && (
            <>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Ko‘rinadigan ism
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  placeholder="Masalan: Jasur Karimov"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Login (@username, ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={24}
                  placeholder="jasur_pro"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Email (ixtiyoriy)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={160}
                  placeholder="ism@example.com"
                  autoComplete="email"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Parol (kamida 6 ta belgi)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
            </>
          )}

          {mode === 'login' && (
            <>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Login (@username) yoki Email
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  maxLength={160}
                  placeholder="jasur_pro"
                  autoComplete="username"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Parol
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
              </div>
            </>
          )}

          {shownError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {shownError}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {busy
              ? 'Kuting...'
              : mode === 'quick'
              ? 'Darhol kirish'
              : mode === 'register'
              ? 'Akkount ochish'
              : 'Kirish'}
          </button>
        </form>
      </div>
    </div>
  );
}
