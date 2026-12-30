'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, BookOpen, Briefcase, Globe, Lock, ShieldCheck, Terminal, Users } from 'lucide-react';
import { useApp } from '@/lib/auth-context';
import { Button, Card, Input, Label } from '@/components/ui';

type PortalKey = 'family' | 'staff' | 'dev';

const PORTAL_META: Record<PortalKey, { title: string; subtitle: string; color: string; icon: React.ReactNode; defaultEmail: string; redirect: string }> = {
  family: {
    title: 'Family & Campus Portal Sign In',
    subtitle: 'For Parents, Guardians, School Students & FYJC/SYJC Junior College learners.',
    color: 'bg-[#0F766E]',
    icon: <Users className="h-5 w-5" />,
    defaultEmail: 'parent@schoolos.demo',
    redirect: '/family',
  },
  staff: {
    title: 'Faculty & College Admin Sign In',
    subtitle: 'For Teachers, Admin Officers, Accounts Department, Principal & Management.',
    color: 'bg-[#1E3A5F]',
    icon: <Briefcase className="h-5 w-5" />,
    defaultEmail: 'principal@schoolos.demo',
    redirect: '/staff',
  },
  dev: {
    title: 'Developer & Super Admin Sign In',
    subtitle: 'Platform telemetry, multi-tenant SaaS provisioning, RBAC & audit logs.',
    color: 'bg-slate-900',
    icon: <Terminal className="h-5 w-5" />,
    defaultEmail: 'superadmin@schoolos.demo',
    redirect: '/dev',
  },
};

const DEMO_ACCOUNTS = [
  { portal: 'family' as PortalKey, role: 'Parent', email: 'parent@schoolos.demo' },
  { portal: 'family' as PortalKey, role: 'Student (Jr. College)', email: 'student.jr@schoolos.demo' },
  { portal: 'staff' as PortalKey, role: 'Teacher', email: 'teacher@schoolos.demo' },
  { portal: 'staff' as PortalKey, role: 'Admin', email: 'admin@schoolos.demo' },
  { portal: 'staff' as PortalKey, role: 'Accounts', email: 'accounts@schoolos.demo' },
  { portal: 'staff' as PortalKey, role: 'Principal', email: 'principal@schoolos.demo' },
  { portal: 'staff' as PortalKey, role: 'Management', email: 'management@schoolos.demo' },
  { portal: 'dev' as PortalKey, role: 'Super Admin', email: 'superadmin@schoolos.demo' },
];

function LoginContent() {
  const { login, lang, setLang, t } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramPortal = searchParams.get('portal');
  const activePortal: PortalKey =
    paramPortal === 'family' || paramPortal === 'staff' || paramPortal === 'dev' ? paramPortal : 'family';

  const meta = PORTAL_META[activePortal];
  const [email, setEmail] = useState(meta.defaultEmail);
  const [password, setPassword] = useState('SchoolOS@2026');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setEmail(PORTAL_META[activePortal].defaultEmail);
    setError('');
  }, [activePortal]);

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
      if (paramPortal === 'family' || paramPortal === 'staff' || paramPortal === 'dev') {
        router.replace(`/${paramPortal}`);
        return;
      }
      const role = res.user?.primaryRole;
      if (role === 'PARENT' || role === 'STUDENT') router.replace('/family');
      else if (role === 'SUPER_ADMIN') router.replace('/dev');
      else router.replace('/staff');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F8FAFC] lg:flex-row">
      {/* Left Side-Themed Panel */}
      <div className={`flex flex-col justify-between p-8 text-white transition-colors lg:w-[46%] lg:p-12 ${meta.color}`}>
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight">{t('appName')}</p>
              <p className="text-xs text-white/75">{t('institutionTag')}</p>
            </div>
          </Link>
          <div className="flex items-center gap-1 rounded-lg bg-white/10 p-1 text-xs">
            <Globe className="ml-1 h-3.5 w-3.5 text-white/75" />
            <button type="button" onClick={() => setLang('en')} className={`rounded px-2 py-0.5 ${lang === 'en' ? 'bg-white text-slate-900 font-semibold' : 'text-white/80'}`}>EN</button>
            <button type="button" onClick={() => setLang('mr')} className={`rounded px-2 py-0.5 ${lang === 'mr' ? 'bg-white text-slate-900 font-semibold' : 'text-white/80'}`}>मराठी</button>
          </div>
        </div>

        <div className="my-12 max-w-md">
          <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium">
            {meta.icon}
            <span>{activePortal.toUpperCase()} WORKSPACE</span>
          </div>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight lg:text-4xl">{meta.title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80">{meta.subtitle}</p>
          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-6 text-xs text-white/80">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <span>RBAC, MFA &amp; DPDP-ready children&apos;s privacy controls</span>
            </div>
            <div className="flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <span>Immutable fee ledger &amp; HMAC-verified receipts</span>
            </div>
          </div>
        </div>

        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to all 3 portals
        </Link>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-1 items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-5">
          {/* Quick Portal Switcher Pills */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-1.5 text-xs">
            {(['family', 'staff', 'dev'] as PortalKey[]).map((pk) => (
              <Link
                key={pk}
                href={`/login?portal=${pk}`}
                className={`rounded-lg px-2 py-2 text-center font-medium transition-colors ${
                  activePortal === pk
                    ? `${PORTAL_META[pk].color} text-white`
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {pk === 'family' ? 'Family' : pk === 'staff' ? 'Staff / Admin' : 'Developer'}
              </Link>
            ))}
          </div>

          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
              )}
              <div>
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {mfaRequired && (
                <div>
                  <Label htmlFor="mfaCode">{t('auth.mfaCode')}</Label>
                  <Input id="mfaCode" inputMode="numeric" maxLength={6} required value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} />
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

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-50" />}>
      <LoginContent />
    </Suspense>
  );
}
