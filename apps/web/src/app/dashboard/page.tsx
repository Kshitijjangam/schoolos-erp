'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Megaphone, ArrowRight, Bell, CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, StatCard } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function DashboardPage() {
  const { user, lang, t, hasPermission, hasRole } = useApp();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [kpis, setKpis] = useState<any>(null);
  const [notifCount, setNotifCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiFetch('/comms/announcements').then(setAnnouncements).catch(() => {});
    apiFetch('/institution/events').then(setEvents).catch(() => {});
    apiFetch('/comms/notifications').then((r) => setNotifCount(r.unreadCount || 0)).catch(() => {});
    if (hasPermission('reports.read')) {
      apiFetch('/analytics/management-dashboard').then((r) => setKpis(r.kpis)).catch(() => {});
    }
  }, [user, hasPermission]);

  const quickLinks = [
    hasRole('PARENT', 'ADMIN', 'PRINCIPAL', 'SUPER_ADMIN') && { href: '/parent', title: t('nav.parent'), desc: 'Attendance, marks, homework, fees & receipts' },
    hasRole('STUDENT', 'TEACHER', 'ADMIN', 'PRINCIPAL', 'SUPER_ADMIN') && { href: '/student', title: t('nav.student'), desc: 'Timetable, assignments & FYJC/SYJC Science labs' },
    hasRole('TEACHER', 'ADMIN', 'PRINCIPAL', 'SUPER_ADMIN') && { href: '/teacher', title: t('nav.teacher'), desc: 'Daily attendance register, homework & marks entry' },
    hasRole('ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'MANAGEMENT') && { href: '/admin', title: t('nav.admin'), desc: 'Students, guardians, classes, exams & operations' },
    hasRole('ACCOUNTS', 'ADMIN', 'PRINCIPAL', 'SUPER_ADMIN') && { href: '/accounts', title: t('nav.accounts'), desc: 'Fee structures, demands, reconciliation & receipts' },
    hasPermission('reports.read') && { href: '/management', title: t('nav.management'), desc: 'Live KPI charts, strength & workload analytics' },
  ].filter(Boolean) as { href: string; title: string; desc: string }[];

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {t('dashboard.welcome')}, {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.institutionName} • Academic Year 2026–2027
          </p>
        </div>

        {kpis && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label={t('management.totalStudents')} value={kpis.totalStudents} tone="blue" />
            <StatCard label={t('management.attendanceRate')} value={`${kpis.attendanceRate}%`} tone="teal" />
            <StatCard
              label={t('accounts.collectionRate')}
              value={`${kpis.collectionRate}%`}
              sub={`₹${Number(kpis.feeCollected).toLocaleString('en-IN')} collected`}
              tone="green"
            />
            <StatCard
              label="Pending Approvals"
              value={kpis.pendingTasks}
              sub={`${kpis.pendingLeaves} leave • ${kpis.pendingCertificates} cert`}
              tone="amber"
            />
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-[#1E3A5F]" />
                  {t('dashboard.recentAnnouncements')}
                </CardTitle>
                <Badge tone="slate">{announcements.length}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {announcements.length === 0 ? (
                <EmptyState title={t('common.noData')} />
              ) : (
                announcements.map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {lang === 'mr' && a.titleMr ? a.titleMr : a.title}
                      </p>
                      <Badge tone={a.category === 'EMERGENCY' ? 'red' : a.category === 'FEE' ? 'amber' : 'blue'}>
                        {a.category}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {lang === 'mr' && a.bodyMr ? a.bodyMr : a.body}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      {new Date(a.publishedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#0F766E]" />
                  {t('dashboard.upcomingEvents')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {events.length === 0 ? (
                  <EmptyState title={t('common.noData')} />
                ) : (
                  events.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-3 rounded-lg border border-slate-100 p-3">
                      <div className="rounded-md bg-[#1E3A5F]/10 px-2.5 py-1.5 text-center">
                        <p className="text-[10px] font-semibold uppercase text-[#1E3A5F]">
                          {new Date(ev.eventDate).toLocaleString('en-IN', { month: 'short' })}
                        </p>
                        <p className="text-sm font-bold text-[#1E3A5F]">
                          {new Date(ev.eventDate).getDate()}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {lang === 'mr' && ev.titleMr ? ev.titleMr : ev.title}
                        </p>
                        {ev.location && <p className="mt-0.5 text-[11px] text-slate-500">{ev.location}</p>}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#1E3A5F]" />
                  {t('nav.notifications')}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>{notifCount} unread alerts</span>
                </div>
                <Link href="/notifications" className="text-xs font-medium text-[#1E3A5F] hover:underline">
                  {t('common.viewAll')}
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h2 className="mb-3 text-sm font-semibold text-slate-900">{t('dashboard.quickActions')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickLinks.map((q) => (
              <Link key={q.href} href={q.href}>
                <Card className="group h-full p-4 transition-colors hover:border-[#1E3A5F]/40">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-900">{q.title}</p>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E3A5F]" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{q.desc}</p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
