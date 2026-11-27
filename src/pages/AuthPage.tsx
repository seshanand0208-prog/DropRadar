// src/pages/AuthPage.tsx
import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RadarMark } from '../components/RadarMark';

export function AuthPage({ defaultMode = 'login' }: { defaultMode?: 'login' | 'signup' }) {
  const [mode, setMode] = useState<'login' | 'signup'>(defaultMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { signInWithGoogle, loginWithEmail, registerWithEmail } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/platforms';

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate(redirect);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'signup') {
        await registerWithEmail(name, email, password);
      } else {
        await loginWithEmail(email, password);
      }
      navigate(redirect);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-2.5 mb-2">
          <RadarMark className="w-7 h-7" />
          <span className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">DropRadar</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
          {mode === 'login' ? 'Sign in to your account' : 'Create your DropRadar account'}
        </h1>
        <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
          Sync price-drop alerts, saved watchlists, and personal savings across devices.
        </p>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="mt-6 w-full flex items-center justify-center gap-3 py-3 px-4 min-h-[44px] rounded-xl border border-slate-300 dark:border-[#253152] bg-[#F7F8FA] dark:bg-[#0B1020] text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors cursor-pointer disabled:opacity-60"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-[#525D73] dark:text-[#94A3B8]">
          <div className="flex-1 h-px bg-slate-200 dark:bg-[#253152]" />
          <span>or with email</span>
          <div className="flex-1 h-px bg-slate-200 dark:bg-[#253152]" />
        </div>

        {/* Mode switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF1F6] dark:bg-[#1B243D] mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'login'
                ? 'bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020]'
                : 'text-[#525D73] dark:text-[#94A3B8]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'signup'
                ? 'bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020]'
                : 'text-[#525D73] dark:text-[#94A3B8]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-[#525D73] dark:text-[#94A3B8] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-300 dark:border-[#253152] text-sm text-[#0B1020] dark:text-[#F8FAFC]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#525D73] dark:text-[#94A3B8] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-300 dark:border-[#253152] text-sm text-[#0B1020] dark:text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#525D73] dark:text-[#94A3B8] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-300 dark:border-[#253152] text-sm text-[#0B1020] dark:text-[#F8FAFC]"
            />
          </div>

          {error && (
            <div role="alert" className="text-xs font-medium text-[#D93829] dark:text-[#FF6B5E]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold hover:bg-[#b8f329] transition-colors cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
