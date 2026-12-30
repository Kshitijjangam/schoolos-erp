'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Briefcase,
  ClipboardCheck,
  FileCheck2,
  Globe,
  LogOut,
  MessageSquare,
  ReceiptIndianRupee,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';
import { Badge, Card, CardContent, CardHeader, CardTitle, StatCard, formatINR } from '@/components/ui';

export default function StaffOperationsDeskPage() {
  const { user, loading, logout, lang, setLang, hasPermission } = useApp();
  const router = useRouter();
  const [kpis, setKpis] = useState<any>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [admissions, setAdmissions] = useState<any[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login?portal=staff');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    if (hasPermission('reports.read')) {
      apiFetch('/analytics/management-dashboard').then((r) => setKpis(r.kpis)).catch(() => {});
    }
    apiFetch('/academics/teacher-assignments').then(setAssignments).catch(() => {});
    if (hasPermission('students.read')) {
      apiFetch('/people/admissions?pageSize=5').then((r) => setAdmissions(r.data || [])).catch(() => {});
    }
  }, [user, hasPermission]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#1E3A5F] border-t-transparent" />
      </div>
    );
  }

  const modules = [
    { href: '/teacher', title: 'Attendance & Faculty Desk', desc: 'Daily register, duplicate prevention, homework & marks entry', icon: <ClipboardCheck className="h-5 w-5" />, tone: 'text-[#1E3A5F] bg-[#1E3A5F]/10' },
    { href: '/admin', title: 'Administration ERP Console', desc: 'Students, M:N guardians, classes, exams, library, transport, DPDP', icon: <ShieldCheck className="h-5 w-5" />, tone: 'text-sky-700 bg-sky-50' },
    { href: '/accounts', title: 'Accounts & Fee Ledger', desc: 'Fee structures, demand generation, reconciliation & receipts', icon: <ReceiptIndianRupee className="h-5 w-5" />, tone: 'text-emerald-700 bg-emerald-50' },
    { href: '/management', title: 'Principal & Executive Analytics', desc: 'Live Recharts strength, workload, pass rates & dues KPIs', icon: <BarChart3 className="h-5 w-5" />, tone: 'text-teal-700 bg-teal-50' },
    { href: '/messages', title: 'Parent–Staff Messaging', desc: 'Audited communication threads with SLA visibility', icon: <MessageSquare className="h-5 w-5" />, tone: 'text-slate-700 bg-slate-100' },
    { href: '/ai-assistant', title: 'AI Circular & Summary Studio', desc: 'Draft-only circulars & read-only report queries (review required)', icon: <Sparkles className="h-5 w-5" />, tone: 'text-amber-700 bg-amber-50' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Distinct Institutional Navy Operations Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#1E3A5F] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
              <Briefcase className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight">Faculty &amp; College Operations Desk</span>
                <span className="hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide sm:inline">SIDE 2</span>
              </div>
              <p className="text-[11px] text-slate-300">{user.institutionName} • {user.primaryRole.replace(/_/g, ' ')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-white/10 p-0.5 text-xs">
              <Globe className="ml-1 mr-0.5 h-3.5 w-3.5 text-slate-300" />
              <button onClick={() => setLang('en')} className={`rounded px-1.5 py-0.5 font-medium ${lang === 'en' ? 'bg-white text-[#1E3A5F]' : 'text-slate-200'}`}>EN</button>
              <button onClick={() => setLang('mr')} className={`rounded px-1.5 py-0.5 font-medium ${lang === 'mr' ? 'bg-white text-[#1E3A5F]' : 'text-slate-200'}`}>मराठी</button>
            </div>
            <Link href="/" className="hidden items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 sm:inline-flex">
              <ArrowRightLeft className="h-3.5 w-3.5" /> Switch Side
            </Link>
            <button onClick={async () => { await logout(); router.replace('/'); }} className="rounded-lg p-2 text-slate-200 hover:bg-white/15" title="Sign Out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Operations Command Center</h1>
            <p className="text-sm text-slate-500">Signed in as {user.fullName} ({user.email})</p>
          </div>
          <Badge tone="blue">Academic Year 2026–2027</Badge>
        </div>

        {kpis && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Enrolled Students" value={kpis.totalStudents} sub={`${kpis.totalTeachers} faculty • ${kpis.totalStaff} staff`} icon={<Users className="h-4 w-4" />} tone="blue" />
            <StatCard label="Attendance Rate" value={`${kpis.attendanceRate}%`} sub="All marked sessions" icon={<ClipboardCheck className="h-4 w-4" />} tone="teal" />
            <StatCard label="Fee Collected" value={formatINR(kpis.feeCollected)} sub={`${kpis.collectionRate}% of ${formatINR(kpis.feeBilled)}`} icon={<ReceiptIndianRupee className="h-4 w-4" />} tone="green" />
            <StatCard label="Pending Tasks" value={kpis.pendingTasks} sub={`${kpis.pendingLeaves} leave • ${kpis.pendingCertificates} cert`} icon={<FileCheck2 className="h-4 w-4" />} tone="amber" />
          </div>
        )}

        {/* 6 Operations Desk Modules */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <Link key={m.href} href={m.href}>
              <Card className="group h-full p-5 transition-colors hover:border-[#1E3A5F]/50">
                <div className="flex items-start justify-between">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${m.tone}`}>{m.icon}</div>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E3A5F]" />
                </div>
                <h2 className="mt-4 text-sm font-semibold text-slate-900">{m.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{m.desc}</p>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-[#1E3A5F]" /> Active Faculty &amp; Subject Allocations</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {assignments.slice(0, 6).map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">{a.division.schoolClass.name} — Div {a.division.name} • {a.subject.name}</p>
                    <p className="text-[11px] text-slate-500">{a.teacher.fullName}</p>
                  </div>
                  <Badge tone={a.isClassTeacher ? 'teal' : 'slate'}>{a.isClassTeacher ? 'Class Teacher' : 'Subject'}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-[#0F766E]" /> Recent Admissions Queue</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {admissions.length === 0 ? (
                <p className="text-slate-500">Admissions data restricted to authorized administrative roles.</p>
              ) : (
                admissions.map((ad) => (
                  <div key={ad.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                    <div>
                      <p className="font-semibold text-slate-900">{ad.studentName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{ad.applicationNo} • {ad.guardianName}</p>
                    </div>
                    <Badge tone={ad.status === 'APPROVED' ? 'green' : 'blue'}>{ad.status}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
          <span>SchoolOS Institutional Operations Desk</span>
          <div className="flex items-center gap-4">
            <Link href="/family" className="hover:text-[#0F766E]">Family &amp; Student Portal</Link>
            <Link href="/dev" className="flex items-center gap-1 hover:text-slate-900"><Terminal className="h-3.5 w-3.5" /> Developer Console</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
