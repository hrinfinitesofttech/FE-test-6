'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../context/ERPContext';
import {
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Users,
  PencilRuler,
  ShoppingCart,
  Boxes,
  Factory,
  Truck,
  Receipt,
} from 'lucide-react';

const REMEMBER_KEY = 'uma_erp_remembered_username';

/** The real order-to-cash flow this ERP runs — shown as a calm process strip on the brand panel. */
const FLOW = [
  { icon: Users, label: 'Lead & Quotation' },
  { icon: PencilRuler, label: 'Design & BOM' },
  { icon: ShoppingCart, label: 'Purchase' },
  { icon: Boxes, label: 'Store' },
  { icon: Factory, label: 'Production' },
  { icon: Truck, label: 'Dispatch' },
  { icon: Receipt, label: 'Invoice & Payment' },
];

export default function LoginPage() {
  const router = useRouter();
  const { loginWithBackend, isAuthenticated, isAuthReady } = useERP();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Restore remembered username (username only — never the password)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setUsername(saved);
        setRememberMe(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Already signed in → straight to dashboard
  useEffect(() => {
    if (isAuthReady && isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthReady, isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser) {
      setError('Please enter your username, email, or employee ID.');
      return;
    }
    if (!cleanPass) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithBackend(cleanUser, cleanPass);
      if (res.success) {
        try {
          if (rememberMe) localStorage.setItem(REMEMBER_KEY, cleanUser);
          else localStorage.removeItem(REMEMBER_KEY);
        } catch {
          /* ignore */
        }
        router.push('/');
        return;
      }
      setError(res.error || 'Invalid username or password. Please verify your credentials.');
      setLoading(false);
    } catch (err: any) {
      console.warn('Backend login attempt encountered error:', err);
      setError(err?.data?.error || err?.message || 'Authentication service error. Please try again.');
      setLoading(false);
    }
  };

  const inputBase =
    'w-full h-12 pl-11 bg-white border border-slate-300 rounded-lg text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-600/15 disabled:opacity-60';

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(420px,0.9fr)] bg-white">
      {/* ───────── BRAND PANEL ───────── */}
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0B1B33] text-white px-12 xl:px-16 py-12">
        {/* engineering grid */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white p-1.5 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/uma-mark.png" alt="Uma Techno Fab" className="w-full h-full object-contain" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-bold tracking-[0.16em]">UMA TECHNO FAB</div>
            <div className="text-xs text-teal-300 font-medium mt-0.5">Engineering · Manufacturing · Turnkey Solutions</div>
          </div>
        </div>

        <div className="relative max-w-xl">
          <h1 className="text-4xl xl:text-5xl font-bold leading-[1.1] tracking-tight">
            Smart manufacturing.
            <br />
            <span className="text-teal-300">Smarter management.</span>
          </h1>
          <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-md">
            One connected ERP for food, pharma and chemical machinery fabrication — from the first enquiry to the final payment.
          </p>

          <ol className="mt-10 grid grid-cols-2 gap-x-6 gap-y-3 max-w-md">
            {FLOW.map(({ icon: Icon, label }, i) => (
              <li key={label} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="w-8 h-8 rounded-lg bg-white/8 border border-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-teal-300" aria-hidden />
                </span>
                <span className="leading-tight">
                  <span className="text-[11px] text-slate-500 font-semibold mr-1.5">{String(i + 1).padStart(2, '0')}</span>
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative flex items-center gap-2.5 text-sm text-slate-300">
          <ShieldCheck className="w-5 h-5 text-teal-300" aria-hidden />
          <span className="font-medium tracking-wide">
            Precision <span className="text-amber-400">•</span> Quality <span className="text-amber-400">•</span> Innovation
          </span>
        </div>
      </section>

      {/* ───────── SIGN-IN ───────── */}
      <main className="flex items-center justify-center px-5 sm:px-10 py-10 bg-slate-50 lg:bg-white">
        <div className="w-full max-w-[400px]">
          {/* compact brand for small screens */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-xl bg-[#0B1B33] p-1.5 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/uma-mark.png" alt="Uma Techno Fab" className="w-full h-full object-contain bg-white rounded-md p-0.5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-[0.14em] text-slate-900">UMA TECHNO FAB</div>
              <div className="text-xs text-teal-700 font-medium">Manufacturing ERP</div>
            </div>
          </div>

          <h2 className="text-[28px] font-bold tracking-tight text-slate-900">Welcome back</h2>
          <p className="mt-1.5 text-[15px] text-slate-500">Sign in to continue to your workspace.</p>

          <div aria-live="assertive">
            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-[13px] text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                <span className="font-medium leading-snug">{error}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            <div>
              <label htmlFor="login-username" className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Username, email or employee ID
              </label>
              <div className="relative">
                <User className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  autoComplete="username"
                  autoFocus
                  disabled={loading}
                  className={`${inputBase} pr-4`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsOn(e.getModifierState('CapsLock'))}
                  onBlur={() => setCapsOn(false)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={loading}
                  className={`${inputBase} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
              {capsOn && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden /> Caps Lock is on
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 accent-teal-700 cursor-pointer"
                />
                Remember me
              </label>
              <Link href="/forgot-password" className="text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="group w-full h-12 mt-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-600/30"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden /> Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="w-[18px] h-[18px] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                </>
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-xs leading-relaxed text-slate-400">
            Authorised personnel only. Access attempts are monitored and logged.
          </p>
        </div>
      </main>
    </div>
  );
}
