'use client';

import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Users, Wallet } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge, Card, CardContent, CardHeader, CardTitle, StatCard, formatINR } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function ManagementDashboardPage() {
  const { t } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/analytics/management-dashboard').then(setData).catch(() => {});
  }, []);

  const k = data?.kpis;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{t('management.title')}</h1>
          <p className="text-sm text-slate-500">Live executive KPIs computed directly from PostgreSQL records</p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label={t('management.totalStudents')} value={k?.totalStudents ?? '—'} sub={`${k?.totalTeachers ?? 0} teachers • ${k?.totalStaff ?? 0} staff`} icon={<Users className="h-4 w-4" />} tone="blue" />
          <StatCard label={t('management.attendanceRate')} value={k ? `${k.attendanceRate}%` : '—'} sub="All marked sessions" icon={<CheckCircle2 className="h-4 w-4" />} tone="teal" />
          <StatCard label={t('accounts.collected')} value={k ? formatINR(k.feeCollected) : '—'} sub={k ? `${k.collectionRate}% of ${formatINR(k.feeBilled)}` : ''} icon={<Wallet className="h-4 w-4" />} tone="green" />
          <StatCard label={t('management.passRate')} value={k ? `${k.passRate}%` : '—'} sub={k ? `Avg score: ${k.avgExamScore}%` : ''} icon={<Award className="h-4 w-4" />} tone="amber" />
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>{t('management.classStrength')}</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.classStrength || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="className" interval={0} angle={-18} textAnchor="end" height={54} tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="students" fill="#1E3A5F" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('management.teacherWorkload')}</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.teacherWorkload || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" interval={0} angle={-12} textAnchor="end" height={48} tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="subjectAssignments" name="Assignments" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="weeklyPeriods" name="Weekly Periods" fill="#64748b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Admissions Funnel</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {Object.entries(data?.admissionFunnel || {}).map(([status, count]) => (
                <div key={status} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                  <p className="text-lg font-bold text-slate-900">{String(count)}</p>
                  <p className="text-[11px] font-medium text-slate-500">{status}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Operational Snapshot</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between rounded-lg border border-slate-100 p-3"><span>Outstanding Fee Dues</span><Badge tone="amber">{formatINR(k?.feeOutstanding)}</Badge></div>
              <div className="flex justify-between rounded-lg border border-slate-100 p-3"><span>Parent-Teacher Messages</span><Badge tone="blue">{k?.recentMessagesCount ?? 0}</Badge></div>
              <div className="flex justify-between rounded-lg border border-slate-100 p-3"><span>Pending Admin Approvals</span><Badge tone="slate">{k?.pendingTasks ?? 0}</Badge></div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
