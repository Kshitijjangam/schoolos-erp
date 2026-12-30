'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Globe, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '@/lib/auth-context';
import { Button, Card, Input, Label } from '@/components/ui';

const DEMO_ACCOUNTS = [
  { role: 'Principal', email: 'principal@schoolos.demo', dest: '/management' },
  { role: 'Admin', email: 'admin@schoolos.demo', dest: '/admin' },
  { role: 'Accounts', email: 'accounts@schoolos.demo', dest: '/accounts' },
  { role: 'Teacher', email: 'teacher@schoolos.demo', dest: '/teacher' },
  { role: 'Parent', email: 'parent@schoolos.demo', dest: '/parent' },
  { role: 'Student (Jr. College)', email: 'student.jr@schoolos.demo', dest: '/student' },
  { role: 'Management', email: 'management@schoolos.demo', dest: '/management' },
  { role: 'Super Admin', email: 'superadmin@schoolos.demo', dest: '/super-admin' },
];

export default function LoginPage() {
  const { login, lang, setLang, t } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState('parent@schoolos.demo');
  const [password, setPassword] = useState('SchoolOS@2026');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password, mfaRequired ? mfaCode : undefined);
      if (res.mfaRequired) {
        setMfaRequired(true);
        return;
      }
      const role = res.user?.primaryRole;
      if (role === 'PARENT') router.replace('/parent');
      else if (role === 'STUDENT') router.replace('/student');
      else if (role === 'TEACHER') router.replace('/teacher');
      else if (role === 'ACCOUNTS') router.replace('/accounts');
      else if (role === 'MANAGEMENT' || role === 'PRINCIPAL') router.replace('/management');
      else if (role === 'SUPER_ADMIN') router.replace('/super-admin');
      else router.replace('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F8FAFC] lg:flex-row">
      {/* Left Institutional Panel */}
      <div className="flex flex-col justify-between bg-[#1E3A5F] p-8 text-white lg:w-[46%] lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight">{t('appName')}</p>
              <p className="text-xs text-slate-300">{t('institutionTag')}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-white/10 p-1 text-xs">
            <Globe className="ml-1 h-3.5 w-3.5 text-slate-300" />
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded px-2 py-0.5 ${lang === 'en' ? 'bg-white text-[#1E3A5F] font-semibold' : 'text-slate-200'}`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('mr')}
              className={`rounded px-2 py-0.5 ${lang === 'mr' ? 'bg-white text-[#1E3A5F] font-semibold' : 'text-slate-200'}`}
            >
              मराठी
            </button>
          </div>
        </div>

        <div className="my-12 max-w-md">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight lg:text-4xl">
            Parents&apos; Association English School &amp; Junior College
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-200">
            Shahunagar, Satara, Maharashtra. One unified operating system connecting Nursery through Standard X and
            FYJC / SYJC Science with parents, teachers, accounts, and leadership.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-6 text-xs text-slate-200">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
              <span>RBAC, MFA &amp; DPDP-ready children&apos;s privacy controls</span>
            </div>
            <div className="flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
              <span>Immutable fee ledger &amp; HMAC-verified payment receipts</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-300">
          White-label SaaS-ready platform • Synthetic development environment
        </p>
      </div>

      {/* Right Sign-in Form */}
      <div className="flex flex-1 items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{t('auth.title')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('auth.subtitle')}</p>
          </div>

          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
              )}
              <div>
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@schoolos.demo"
                />
              </div>
              <div>
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {mfaRequired && (
                <div>
                  <Label htmlFor="mfaCode">{t('auth.mfaCode')}</Label>
                  <Input
                    id="mfaCode"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="6-digit TOTP code"
                  />
                </div>
              )}
              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? t('common.loading') : t('auth.signIn')}
              </Button>
            </form>
          </Card>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-700">{t('auth.demoAccounts')}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{t('auth.demoNote')}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('SchoolOS@2026');
                    setError('');
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    email === acc.email
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/10 text-[#1E3A5F]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {acc.role}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
