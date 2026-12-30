'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, ReceiptIndianRupee, ShieldCheck, Wallet } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  Select,
  StatCard,
  formatINR,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function AccountsPage() {
  const { t } = useApp();
  const [summary, setSummary] = useState<any>(null);
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [years, setYears] = useState<any[]>([]);
  const [demandOpen, setDemandOpen] = useState(false);
  const [form, setForm] = useState({ studentId: '', title: 'Lab & Activity Fee — Term 2', baseAmount: '4500', discountAmount: '0', dueDate: '2027-02-10' });
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadAll = async () => {
    const [sum, lg, pay, rc, st, yr] = await Promise.all([
      apiFetch('/finance/summary'),
      apiFetch('/finance/ledgers'),
      apiFetch('/finance/payments'),
      apiFetch('/finance/receipts'),
      apiFetch('/people/students?pageSize=50'),
      apiFetch('/institution/academic-years'),
    ]);
    setSummary(sum);
    setLedgers(lg);
    setPayments(pay);
    setReceipts(rc);
    setStudents(st.data || []);
    setYears(yr);
    if (!form.studentId && st.data?.[0]) {
      setForm((f) => ({ ...f, studentId: st.data[0].id }));
    }
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const handleGenerateDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentYear = years.find((y) => y.isCurrent) || years[0];
    await apiFetch('/finance/ledgers/demand', {
      method: 'POST',
      body: JSON.stringify({
        academicYearId: currentYear?.id,
        studentId: form.studentId,
        title: form.title,
        baseAmount: Number(form.baseAmount),
        discountAmount: Number(form.discountAmount),
        dueDate: form.dueDate,
      }),
    });
    setDemandOpen(false);
    showToast('Fee demand generated and guardian notified.');
    loadAll();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">{toast}</div>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">{t('accounts.title')}</h1>
            <p className="text-sm text-slate-500">Immutable ledger, payment verification, reconciliation, and sequential receipts</p>
          </div>
          <Button onClick={() => setDemandOpen(true)}>
            <Plus className="h-4 w-4" /> {t('accounts.generateDemand')}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label={t('accounts.billed')} value={formatINR(summary?.totalBilled)} icon={<Wallet className="h-4 w-4" />} tone="blue" />
          <StatCard label={t('accounts.collected')} value={formatINR(summary?.totalCollected)} icon={<CheckCircle2 className="h-4 w-4" />} tone="green" />
          <StatCard label={t('accounts.outstanding')} value={formatINR(summary?.outstanding)} icon={<ReceiptIndianRupee className="h-4 w-4" />} tone="amber" />
          <StatCard label={t('accounts.collectionRate')} value={`${summary?.collectionRate ?? 0}%`} sub={`${summary?.unreconciledCount ?? 0} unreconciled`} icon={<ShieldCheck className="h-4 w-4" />} tone="teal" />
        </div>

        <Card>
          <CardHeader><CardTitle>Student Fee Ledgers ({ledgers.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr><th className="py-2">Demand</th><th className="py-2">Student</th><th className="py-2">Title</th><th className="py-2">Total</th><th className="py-2">Paid</th><th className="py-2">Due</th><th className="py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgers.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 font-mono text-[11px]">{l.demandCode}</td>
                    <td className="py-2.5 font-semibold text-slate-900">{l.student?.fullName}</td>
                    <td className="py-2.5">{l.title}</td>
                    <td className="py-2.5">{formatINR(l.totalAmount)}</td>
                    <td className="py-2.5 text-emerald-700">{formatINR(l.paidAmount)}</td>
                    <td className="py-2.5">{l.dueDate.slice(0, 10)}</td>
                    <td className="py-2.5"><Badge tone={l.status === 'PAID' ? 'green' : l.status === 'PARTIAL' ? 'blue' : 'amber'}>{l.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Gateway Transactions &amp; Reconciliation</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3">
                  <div>
                    <p className="font-semibold text-slate-900">{p.student?.fullName} — {formatINR(p.amount)}</p>
                    <p className="font-mono text-[11px] text-slate-500">{p.providerRef || p.providerOrderId} • {p.method}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={p.status === 'SUCCESS' ? 'green' : p.status === 'FAILED' ? 'red' : 'amber'}>{p.status}</Badge>
                    {p.isReconciled && <Badge tone="teal">Reconciled</Badge>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('accounts.receipts')}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {receipts.map((rc) => (
                <div key={rc.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                  <div>
                    <p className="font-mono font-semibold text-slate-900">{rc.receiptNumber}</p>
                    <p className="text-[11px] text-slate-500">{rc.payment?.student?.fullName} • {new Date(rc.issuedAt).toLocaleDateString('en-IN')}</p>
                  </div>
                  <span className="font-semibold text-emerald-700">{formatINR(rc.payment?.amount)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Modal open={demandOpen} title={t('accounts.generateDemand')} onClose={() => setDemandOpen(false)}>
          <form onSubmit={handleGenerateDemand} className="space-y-3">
            <div>
              <Label>Student</Label>
              <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.admissionNo})</option>)}
              </Select>
            </div>
            <div><Label>Fee Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Base Amount (INR)</Label><Input type="number" required value={form.baseAmount} onChange={(e) => setForm({ ...form, baseAmount: e.target.value })} /></div>
              <div><Label>Discount / Scholarship</Label><Input type="number" value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} /></div>
            </div>
            <div><Label>Due Date</Label><Input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDemandOpen(false)}>Cancel</Button>
              <Button type="submit">Generate Demand</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
