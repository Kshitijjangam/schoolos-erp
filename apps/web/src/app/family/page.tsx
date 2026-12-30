'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRightLeft,
  Bell,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FlaskConical,
  Globe,
  GraduationCap,
  LogOut,
  MessageSquare,
  ReceiptIndianRupee,
  ShieldCheck,
  Terminal,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, StatCard, formatINR } from '@/components/ui';

export default function FamilyPortalPage() {
  const { user, loading, logout, lang, setLang, t } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<'parent' | 'student'>('parent');
  const [children, setChildren] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<any>(null);
  const [attendance, setAttendance] = useState<any>(null);
  const [homework, setHomework] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [hscRecords, setHscRecords] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login?portal=family');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    if (user.primaryRole === 'STUDENT') setMode('student');
    apiFetch('/comms/announcements').then(setAnnouncements).catch(() => {});
    apiFetch('/comms/notifications').then((r) => setUnreadCount(r.unreadCount || 0)).catch(() => {});

    const loadWards = async () => {
      if (user.parentId) {
        const list = await apiFetch<any[]>('/people/students/my-children');
        setChildren(list);
        if (list[0]) setSelectedId(list[0].id);
      } else if (user.studentId) {
        const self = await apiFetch<any>(`/people/students/${user.studentId}`);
        setChildren([self]);
        setSelectedId(self.id);
      } else {
        const res = await apiFetch<any>('/people/students?pageSize=20');
        setChildren(res.data || []);
        if (res.data?.[0]) setSelectedId(res.data[0].id);
      }
    };
    loadWards().catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      apiFetch(`/people/students/${selectedId}`),
      apiFetch(`/attendance/student/${selectedId}`),
      apiFetch(`/learning/homework?studentId=${selectedId}`),
      apiFetch(`/exams/student/${selectedId}/report-cards`),
      apiFetch(`/finance/ledgers?studentId=${selectedId}`),
      apiFetch(`/academics/junior-college/batches?studentId=${selectedId}`),
      apiFetch(`/academics/junior-college/hsc-records?studentId=${selectedId}`),
    ])
      .then(([d, att, hw, res, lg, bt, hsc]) => {
        setDetail(d);
        setAttendance(att);
        setHomework(hw);
        setResults(res.reportCards || []);
        setLedgers(lg);
        setBatches(bt);
        setHscRecords(hsc);
      })
      .catch(() => {});
  }, [selectedId]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-teal-50/30">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#0F766E] border-t-transparent" />
      </div>
    );
  }

  const pendingFees = ledgers.reduce((s, l) => s + Math.max(0, Number(l.totalAmount) - Number(l.paidAmount)), 0);
  const enr = detail?.enrollments?.[0];

  return (
    <div className="min-h-screen bg-[#F4F9F8]">
      {/* Distinct Teal Family Header */}
      <header className="sticky top-0 z-30 border-b border-teal-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              {mode === 'parent' ? <Users className="h-4.5 w-4.5" /> : <GraduationCap className="h-4.5 w-4.5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">Family &amp; Campus Portal</span>
                <Badge tone="teal" className="hidden sm:inline-flex">SIDE 1</Badge>
              </div>
              <p className="text-[11px] text-slate-500">{user.institutionShortName} • Parents &amp; Students</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Switch between Parent & Student view */}
            <div className="hidden items-center rounded-lg border border-teal-200 bg-teal-50 p-0.5 text-xs sm:flex">
              <button
                onClick={() => setMode('parent')}
                className={`rounded-md px-2.5 py-1 font-medium ${mode === 'parent' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-teal-800/70'}`}
              >
                Parent View
              </button>
              <button
                onClick={() => setMode('student')}
                className={`rounded-md px-2.5 py-1 font-medium ${mode === 'student' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-teal-800/70'}`}
              >
                Student View
              </button>
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <Globe className="ml-1 mr-0.5 h-3.5 w-3.5 text-slate-400" />
              <button onClick={() => setLang('en')} className={`rounded px-1.5 py-0.5 font-medium ${lang === 'en' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-slate-500'}`}>EN</button>
              <button onClick={() => setLang('mr')} className={`rounded px-1.5 py-0.5 font-medium ${lang === 'mr' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-slate-500'}`}>मराठी</button>
            </div>

            <Link href="/notifications" className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F766E] px-1 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link href="/" className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 md:inline-flex">
              <ArrowRightLeft className="h-3.5 w-3.5" /> Portals
            </Link>
            <button onClick={async () => { await logout(); router.replace('/'); }} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700" title="Sign Out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Welcome Banner + Sibling Switcher */}
        <div className="rounded-2xl bg-[#0F766E] p-6 text-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium text-teal-100">
                {mode === 'parent' ? 'Parent & Guardian Workspace' : 'Student & Junior College Workspace'}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                {detail ? detail.fullName : user.fullName}
              </h1>
              <p className="mt-1 text-xs text-teal-100">
                {enr ? `${enr.division.schoolClass.name} • Division ${enr.division.name} • Roll ${enr.rollNumber ?? '—'} • ${detail.admissionNo}` : user.email}
              </p>
            </div>
            {children.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {children.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setSelectedId(ch.id)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                      selectedId === ch.id
                        ? 'border-white bg-white text-[#0F766E]'
                        : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {ch.fullName}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Attendance" value={`${attendance?.summary?.percentage ?? 100}%`} sub={`${attendance?.summary?.present ?? 0}P • ${attendance?.summary?.late ?? 0}L`} icon={<UserCheck className="h-4 w-4" />} tone="teal" />
          <StatCard label="Homework Due" value={homework.length} sub="Current class tasks" icon={<BookOpen className="h-4 w-4" />} tone="blue" />
          <StatCard label={mode === 'parent' ? 'Pending Fees' : 'Lab Batches'} value={mode === 'parent' ? formatINR(pendingFees) : batches.length} sub={mode === 'parent' ? 'Online UPI test mode' : 'FYJC/SYJC Science'} icon={mode === 'parent' ? <ReceiptIndianRupee className="h-4 w-4" /> : <FlaskConical className="h-4 w-4" />} tone={mode === 'parent' && pendingFees > 0 ? 'amber' : 'green'} />
          <StatCard label="Results" value={results.length > 0 ? `${results[0].percentage}%` : '—'} sub={results.length > 0 ? `Grade ${results[0].overallGrade}` : 'No published card'} icon={<CheckCircle2 className="h-4 w-4" />} tone="green" />
        </div>

        {/* Quick Deep-Links */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/parent" className="group rounded-xl border border-teal-200/80 bg-white p-4 transition-colors hover:border-[#0F766E]">
            <Users className="h-5 w-5 text-[#0F766E]" />
            <p className="mt-2.5 text-sm font-semibold text-slate-900">Full Parent Portal</p>
            <p className="mt-0.5 text-xs text-slate-500">Fees, receipts, leave, DPDP consent</p>
          </Link>
          <Link href="/student" className="group rounded-xl border border-teal-200/80 bg-white p-4 transition-colors hover:border-[#0F766E]">
            <FlaskConical className="h-5 w-5 text-[#0F766E]" />
            <p className="mt-2.5 text-sm font-semibold text-slate-900">Junior College &amp; Study Hub</p>
            <p className="mt-0.5 text-xs text-slate-500">Practicals, journals, HSC eligibility</p>
          </Link>
          <Link href="/messages" className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#0F766E]">
            <MessageSquare className="h-5 w-5 text-[#1E3A5F]" />
            <p className="mt-2.5 text-sm font-semibold text-slate-900">Teacher Messaging</p>
            <p className="mt-0.5 text-xs text-slate-500">Direct class &amp; principal threads</p>
          </Link>
          <Link href="/notifications" className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#0F766E]">
            <Bell className="h-5 w-5 text-amber-600" />
            <p className="mt-2.5 text-sm font-semibold text-slate-900">Alerts &amp; Circulars</p>
            <p className="mt-0.5 text-xs text-slate-500">{unreadCount} unread notifications</p>
          </Link>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>{mode === 'parent' ? 'Recent Homework & School Diary' : 'Active Homework & Lab Tasks'}</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {homework.length === 0 ? <EmptyState title="No homework assigned" /> : homework.map((hw) => (
                <div key={hw.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{hw.title}</span>
                    <Badge tone="teal">Due {hw.dueDate.slice(0, 10)}</Badge>
                  </div>
                  <p className="mt-1 text-slate-600">{hw.subject.name} — {hw.description}</p>
                </div>
              ))}
              {hscRecords.map((h) => (
                <div key={h.id} className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-teal-900">HSC Eligibility ({h.streamName})</span>
                    <Badge tone="green">{h.isEligible ? 'ELIGIBLE' : 'REVIEW'}</Badge>
                  </div>
                  <p className="mt-1 text-teal-800">{h.eligibilityRemarks}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('dashboard.recentAnnouncements')}</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{lang === 'mr' && a.titleMr ? a.titleMr : a.title}</span>
                    <Badge tone="blue">{a.category}</Badge>
                  </div>
                  <p className="mt-1 text-slate-600">{lang === 'mr' && a.bodyMr ? a.bodyMr : a.body}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Footer cross-links */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-teal-100 pt-4 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" /> DPDP-protected family view</span>
          <div className="flex items-center gap-4">
            <Link href="/staff" className="flex items-center gap-1 hover:text-[#1E3A5F]"><Briefcase className="h-3.5 w-3.5" /> Faculty &amp; Admin Desk</Link>
            <Link href="/dev" className="flex items-center gap-1 hover:text-slate-900"><Terminal className="h-3.5 w-3.5" /> Developer Console</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
