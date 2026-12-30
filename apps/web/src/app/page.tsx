'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Code2,
  Globe,
  GraduationCap,
  Lock,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import { useApp } from '@/lib/auth-context';
import { Badge, Card } from '@/components/ui';

export default function PortalHubPage() {
  const { lang, setLang, t } = useApp();

  const portals = [
    {
      id: 'family',
      href: '/family',
      loginHref: '/login?portal=family',
      badge: 'SIDE 1 • FAMILY & CAMPUS',
      badgeTone: 'teal' as const,
      accentBar: 'bg-[#0F766E]',
      iconBg: 'bg-teal-50 text-[#0F766E]',
      icon: <Users className="h-6 w-6" />,
      title: 'Parent & Student Portal',
      subtitle: 'Mobile-first experience for families, school students & FYJC/SYJC Science learners.',
      roles: ['Parents', 'Guardians', 'School Students', 'Junior College'],
      features: [
        'Multi-child sibling switcher & guardian profiles',
        'Daily attendance, leave applications & teacher remarks',
        'Homework, assignments, results & HSC lab journals',
        'HMAC-verified online fee checkout & immutable receipts',
      ],
      demoHint: 'parent@schoolos.demo / student.jr@schoolos.demo',
      cta: 'Open Family Portal',
    },
    {
      id: 'staff',
      href: '/staff',
      loginHref: '/login?portal=staff',
      badge: 'SIDE 2 • FACULTY & ADMINISTRATION',
      badgeTone: 'blue' as const,
      accentBar: 'bg-[#1E3A5F]',
      iconBg: 'bg-[#1E3A5F]/10 text-[#1E3A5F]',
      icon: <Briefcase className="h-6 w-6" />,
      title: 'Faculty & College Admin Desk',
      subtitle: 'High-efficiency operational workspace for teaching faculty, office staff, accounts & leadership.',
      roles: ['Teachers', 'Admin Staff', 'Accounts', 'Principal', 'Management'],
      features: [
        'Duplicate-proof daily attendance register & correction audit',
        'Marks entry, grading, report card publishing & homework',
        'Admissions, student SIS, M:N guardians & DPDP consents',
        'Fee demands, reconciliation & live Recharts KPI analytics',
      ],
      demoHint: 'teacher@ / admin@ / accounts@ / principal@schoolos.demo',
      cta: 'Open Staff Operations Desk',
    },
    {
      id: 'dev',
      href: '/dev',
      loginHref: '/login?portal=dev',
      badge: 'SIDE 3 • DEVELOPER & SUPER ADMIN',
      badgeTone: 'slate' as const,
      accentBar: 'bg-slate-900',
      iconBg: 'bg-slate-900 text-slate-100',
      icon: <Terminal className="h-6 w-6" />,
      title: 'Developer & Super Admin Console',
      subtitle: 'Platform engineering control plane for SaaS multi-tenancy, telemetry, RBAC & API observability.',
      roles: ['Developers', 'Platform Ops', 'Super Admins'],
      features: [
        'Live PostgreSQL latency, memory, uptime & table row counts',
        'SaaS multi-tenant institution onboarding & switching',
        'Full 8-role × 39-permission RBAC matrix & session revoker',
        'Audit stream, payment/notification event logs & OpenAPI docs',
      ],
      demoHint: 'superadmin@schoolos.demo',
      cta: 'Open Developer Console',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900">{t('appName')}</p>
              <p className="text-[11px] text-slate-500">
                Parents&apos; Association English School &amp; Junior College, Satara
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <Globe className="ml-1.5 mr-1 h-3.5 w-3.5 text-slate-400" />
              <button
                onClick={() => setLang('en')}
                className={`rounded-md px-2 py-1 font-medium ${lang === 'en' ? 'bg-white text-[#1E3A5F] shadow-sm' : 'text-slate-500'}`}
              >
                EN
              </button>
              <button
                onClick={() => setLang('mr')}
                className={`rounded-md px-2 py-1 font-medium ${lang === 'mr' ? 'bg-white text-[#1E3A5F] shadow-sm' : 'text-slate-500'}`}
              >
                मराठी
              </button>
            </div>
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Unified Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>One unified backend • Three dedicated institutional workspaces</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Choose Your SchoolOS Workspace
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Every portal connects to the same live PostgreSQL 16 database and NestJS API with backend-enforced RBAC,
            tenant isolation, and DPDP-ready children&apos;s data privacy controls.
          </p>
        </div>

        {/* 3 Distinct Portal Cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {portals.map((p) => (
            <Card key={p.id} className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
              <div className={`h-1.5 w-full ${p.accentBar}`} />
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center justify-between gap-2">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${p.iconBg}`}>{p.icon}</div>
                  <Badge tone={p.badgeTone}>{p.badge}</Badge>
                </div>

                <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">{p.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{p.subtitle}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {p.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {r}
                    </span>
                  ))}
                </div>

                <ul className="mt-5 flex-1 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[10px] text-slate-500">
                  Demo: {p.demoHint}
                </div>

                <div className="mt-4 flex gap-2">
                  <Link
                    href={p.href}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 ${p.accentBar}`}
                  >
                    <span>{p.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href={p.loginHref}
                    className="flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    title="Sign in specifically for this portal"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Footer Architecture Strip */}
        <div className="mt-12 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">K–10 + Junior College Science</p>
              <p className="mt-0.5 text-slate-500">Unified Nursery through FYJC/SYJC Science with practical batches &amp; HSC tracking.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1E3A5F]" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">Zero-Trust Backend Security</p>
              <p className="mt-0.5 text-slate-500">Every portal enforces JWT sessions, RBAC, tenant isolation &amp; audit logs on the API.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-slate-800" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">OpenAPI &amp; SaaS-Ready</p>
              <p className="mt-0.5 text-slate-500">Live Swagger docs at <code className="rounded bg-slate-100 px-1">/api/docs</code> and instant tenant onboarding.</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
