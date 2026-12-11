'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../context/ERPContext';
import { Lock, User, ArrowRight, AlertCircle, Eye, EyeOff, Loader2, Factory, ShoppingCart, Boxes, TrendingUp, Calculator } from 'lucide-react';
import styles from './login.module.css';
import { UmaLoader } from '@/components/common/UmaLoader';

const REMEMBER_KEY = 'uma_erp_remembered_username';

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

  const features = [
    { label: 'Production', Icon: Factory },
    { label: 'Purchase', Icon: ShoppingCart },
    { label: 'Inventory', Icon: Boxes },
    { label: 'Sales', Icon: TrendingUp },
    { label: 'Accounting', Icon: Calculator },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.brand} aria-hidden={false}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/login/nirghos-logo.png" alt="Nirghos ERP" className={styles.nirghos} />
        <div className={styles.company}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/login/uma-logo.png" alt="Uma Techno Fab" className={styles.umaLogo} />
          <span className={styles.companyName}>UMA TECHNO FAB</span>
        </div>
        <h2 className={styles.tagline}>Smart Manufacturing. Smarter Management.</h2>
        <span className={styles.rule} aria-hidden />
        <p className={styles.blurb}>Integrated ERP for Food, Pharma &amp; Chemical Machinery Manufacturing</p>
        <ul className={styles.features}>
          {features.map(({ label, Icon }) => (
            <li key={label} className={styles.feature}>
              <Icon aria-hidden />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.card} role="main">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/login/factory.png" alt="" aria-hidden className={styles.factory} />
        <h1 className={styles.title}>Welcome Back</h1>
        <p className={styles.subtitle}>Sign in to your UMA TECHNO FAB account</p>
        <span className={styles.rule} aria-hidden />

        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          <div className={styles.field}>
            <User className={styles.fieldIcon} aria-hidden />
            <input
              type="text"
              aria-label="Username"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              disabled={loading}
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <Lock className={styles.fieldIcon} aria-hidden />
            <input
              type={showPassword ? 'text' : 'password'}
              aria-label="Password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={(e) => setCapsOn(e.getModifierState('CapsLock'))}
              onBlur={() => setCapsOn(false)}
              autoComplete="current-password"
              disabled={loading}
              className={styles.input}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className={styles.eye}
            >
              {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </button>
          </div>

          <div className={styles.row}>
            <label className={styles.remember}>
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span className={styles.box} aria-hidden />
              Remember Me
            </label>
            <Link href="/forgot-password" className={styles.forgot}>
              Forgot Password?
            </Link>
          </div>

          <button type="submit" disabled={loading} className={styles.submit}>
            {loading ? 'Signing in…' : 'Sign In'}
            {loading ? <Loader2 className={styles.spin} aria-hidden /> : <ArrowRight aria-hidden />}
          </button>
        </form>

        <div className={styles.messages} aria-live="assertive">
          {error ? (
            <p role="alert" className={styles.error}>
              <AlertCircle aria-hidden /> {error}
            </p>
          ) : capsOn ? (
            <p className={styles.caps}>
              <AlertCircle aria-hidden /> Caps Lock is on
            </p>
          ) : null}
        </div>

        <div className={styles.divider}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/login/nirghos-logo.png" alt="Nirghos ERP" />
        </div>
        <p className={styles.notice}>Authorized personnel only. Access attempts are monitored and logged.</p>
      </div>
      {loading && <UmaLoader variant="screen" message="Signing in…" />}
    </div>
  );
}
