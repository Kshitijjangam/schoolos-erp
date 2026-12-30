'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Bus,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  ReceiptIndianRupee,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Modal,
  StatCard,
  Textarea,
  formatINR,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function ParentPortalPage() {
  const { user, t } = useApp();
  const [children, setChildren] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [tab, setTab] = useState<'overview' | 'attendance' | 'academics' | 'homework' | 'fees' | 'more'>('overview');

  const [studentDetail, setStudentDetail] = useState<any>(null);
  const [attendance, setAttendance] = useState<any>(null);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [results, setResults] = useState<{ reportCards: any[]; remarks: any[] }>({ reportCards: [], remarks: [] });
  const [homework, setHomework] = useState<any[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [toast, setToast] = useState('');

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ fromDate: '', toDate: '', reason: '' });
  const [payingLedgerId, setPayingLedgerId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  useEffect(() => {
    if (!user) return;
    const loadChildren = async () => {
      if (user.parentId) {
        const list = await apiFetch<any[]>('/people/students/my-children');
        setChildren(list);
        if (list[0]) setSelectedId(list[0].id);
      } else {
        const res = await apiFetch<any>('/people/students?pageSize=20');
        setChildren(res.data || []);
        if (res.data?.[0]) setSelectedId(res.data[0].id);
      }
    };
    loadChildren().catch(() => {});
    apiFetch('/institution/holidays').then(setHolidays).catch(() => {});
  }, [user]);

  const refreshChildData = useCallback(async (id: string) => {
    if (!id) return;
    const [detail, att, lv, res, hw, lg, rcp, docList] = await Promise.all([
      apiFetch(`/people/students/${id}`),
      apiFetch(`/attendance/student/${id}`),
      apiFetch(`/attendance/leaves?studentId=${id}`),
      apiFetch(`/exams/student/${id}/report-cards`),
      apiFetch(`/learning/homework?studentId=${id}`),
      apiFetch(`/finance/ledgers?studentId=${id}`),
      apiFetch(`/finance/receipts?studentId=${id}`),
      apiFetch(`/operations/documents?studentId=${id}`),
    ]);
    setStudentDetail(detail);
    setAttendance(att);
    setLeaves(lv);
    setResults(res);
    setHomework(hw);
    setLedgers(lg);
    setReceipts(rcp);
    setDocs(docList);
    const divId = detail?.enrollments?.[0]?.divisionId;
    if (divId) {
      apiFetch(`/academics/timetable?divisionId=${divId}`).then(setTimetable).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (selectedId) refreshChildData(selectedId).catch(() => {});
  }, [selectedId, refreshChildData]);

  const pendingAmount = ledgers.reduce((s, l) => s + Math.max(0, Number(l.totalAmount) - Number(l.paidAmount)), 0);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/attendance/leaves', {
      method: 'POST',
      body: JSON.stringify({ studentId: selectedId, ...leaveForm }),
    });
    setLeaveOpen(false);
    setLeaveForm({ fromDate: '', toDate: '', reason: '' });
    showToast('Leave application submitted for class teacher review.');
    refreshChildData(selectedId);
  };

  const handleTestPayment = async (ledger: any) => {
    setPayingLedgerId(ledger.id);
    try {
      const remaining = Number(ledger.totalAmount) - Number(ledger.paidAmount);
      const init = await apiFetch<any>('/finance/payments/initiate', {
        method: 'POST',
        body: JSON.stringify({
          ledgerId: ledger.id,
          amount: remaining,
          method: 'UPI',
          idempotencyKey: `UI-${ledger.id}-${Date.now()}`,
        }),
      });
      const verified = await apiFetch<any>('/finance/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          paymentId: init.payment.id,
          orderId: init.orderId,
          providerRef: init.testPaymentRef,
          signature: init.testSignature,
        }),
      });
      showToast(`Payment confirmed (TEST_MODE)! Receipt ${verified.receipt?.receiptNumber} issued.`);
      await refreshChildData(selectedId);
    } catch (err: any) {
      showToast(err.message || 'Payment failed');
    } finally {
      setPayingLedgerId(null);
    }
  };

  const handleConsentGrant = async () => {
    await apiFetch('/people/consents', {
      method: 'POST',
      body: JSON.stringify({
        studentId: selectedId,
        purpose: 'SMS_NOTIFICATIONS',
        status: 'GRANTED',
        notes: 'Confirmed by guardian via authenticated Parent Portal',
      }),
    });
    showToast('DPDP verifiable parental consent recorded.');
    refreshChildData(selectedId);
  };

  const activeEnrollment = studentDetail?.enrollments?.[0];
  const dayNames = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}

        {/* Header & Sibling Switcher */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">{t('parent.title')}</h1>
            <p className="text-sm text-slate-500">
              {studentDetail
                ? `${studentDetail.fullName} • ${activeEnrollment?.division?.schoolClass?.name ?? '—'} Div ${activeEnrollment?.division?.name ?? '—'} • ${studentDetail.admissionNo}`
                : t('common.loading')}
            </p>
          </div>
          {children.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {children.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => setSelectedId(ch.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedId === ch.id
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {ch.fullName}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Navigation Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(['overview', 'attendance', 'academics', 'homework', 'fees', 'more'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                tab === k
                  ? 'bg-[#1E3A5F]/10 text-[#1E3A5F]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t(`parent.${k}`)}
            </button>
          ))}
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="Attendance"
            value={`${attendance?.summary?.percentage ?? 100}%`}
            sub={`${attendance?.summary?.present ?? 0}P • ${attendance?.summary?.late ?? 0}L • ${attendance?.summary?.absent ?? 0}A`}
            icon={<UserCheck className="h-4 w-4" />}
            tone="teal"
          />
          <StatCard
            label="Pending Fees"
            value={formatINR(pendingAmount)}
            sub={`${ledgers.filter((l) => l.status !== 'PAID').length} pending instalment(s)`}
            icon={<ReceiptIndianRupee className="h-4 w-4" />}
            tone={pendingAmount > 0 ? 'amber' : 'green'}
          />
          <StatCard
            label="Homework Items"
            value={homework.length}
            sub="Active assignments"
            icon={<BookOpen className="h-4 w-4" />}
            tone="blue"
          />
          <StatCard
            label="Published Results"
            value={results.reportCards.length}
            sub={results.reportCards[0] ? `Latest: ${results.reportCards[0].percentage}% (${results.reportCards[0].overallGrade})` : 'No results yet'}
            icon={<Award className="h-4 w-4" />}
            tone="green"
          />
        </div>

        {/* Tab Contents */}
        {tab === 'overview' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Authorized Guardians &amp; Ward Profile</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                  <div><span className="text-slate-500">Admission No</span><p className="font-semibold text-slate-900">{studentDetail?.admissionNo}</p></div>
                  <div><span className="text-slate-500">GR Number</span><p className="font-semibold text-slate-900">{studentDetail?.grNumber || '—'}</p></div>
                  <div><span className="text-slate-500">Blood Group</span><p className="font-semibold text-slate-900">{studentDetail?.bloodGroup || '—'}</p></div>
                  <div><span className="text-slate-500">Class Teacher</span><p className="font-semibold text-slate-900">{activeEnrollment?.division?.classTeacher?.fullName || '—'}</p></div>
                </div>
                <div>
                  <p className="mb-2 font-semibold text-slate-700">Linked Guardians ({studentDetail?.parents?.length ?? 0})</p>
                  <div className="space-y-2">
                    {studentDetail?.parents?.map((l: any) => (
                      <div key={l.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                        <div>
                          <p className="font-medium text-slate-900">{l.parent.fullName}</p>
                          <p className="text-[11px] text-slate-500">{l.parent.phone} • {l.parent.email}</p>
                        </div>
                        <Badge tone={l.isPrimary ? 'teal' : 'slate'}>{l.relationship}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
                    {t('parent.consentTitle')}
                  </CardTitle>
                  <Button size="sm" variant="outline" className="shrink-0 whitespace-nowrap" onClick={handleConsentGrant}>
                    Confirm SMS Consent
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="text-slate-500">
                  Under India&apos;s DPDP Act 2023 &amp; Rules 2025, verifiable parental consent is logged for non-exempt child data processing purposes.
                </p>
                {studentDetail?.consentRecords?.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{c.purpose.replace(/_/g, ' ')}</p>
                      <p className="text-[11px] text-slate-500">Notice {c.noticeVersion} • {c.verificationType}</p>
                    </div>
                    <Badge tone={c.status === 'GRANTED' ? 'green' : c.status === 'WITHDRAWN' ? 'red' : 'amber'}>
                      {c.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'attendance' && (
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Attendance Register History</CardTitle>
                  <Button size="sm" onClick={() => setLeaveOpen(true)}>{t('parent.applyLeave')}</Button>
                </div>
              </CardHeader>
              <CardContent>
                {attendance?.records?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr><th className="py-2">Date</th><th className="py-2">Session</th><th className="py-2">Status</th><th className="py-2">Remarks</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attendance.records.map((r: any) => (
                          <tr key={r.id}>
                            <td className="py-2.5 font-medium text-slate-900">{r.date}</td>
                            <td className="py-2.5 text-slate-600">{r.sessionType}</td>
                            <td className="py-2.5">
                              <Badge tone={r.status === 'PRESENT' ? 'green' : r.status === 'ABSENT' ? 'red' : 'amber'}>
                                {r.status}
                              </Badge>
                            </td>
                            <td className="py-2.5 text-slate-500">{r.remarks || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="No attendance records yet" />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Leave Applications</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {leaves.length === 0 ? (
                  <EmptyState title="No leave requests" />
                ) : (
                  leaves.map((lv) => (
                    <div key={lv.id} className="rounded-lg border border-slate-100 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {lv.fromDate.slice(0, 10)} → {lv.toDate.slice(0, 10)}
                        </span>
                        <Badge tone={lv.status === 'APPROVED' ? 'green' : lv.status === 'REJECTED' ? 'red' : 'amber'}>
                          {lv.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-slate-600">{lv.reason}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'academics' && (
          <div className="space-y-5">
            {results.reportCards.length === 0 ? (
              <EmptyState title="No published report cards yet" />
            ) : (
              results.reportCards.map((rc) => (
                <Card key={rc.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle>{rc.examination.name}</CardTitle>
                      <div className="flex items-center gap-2">
                        <Badge tone="teal">{rc.percentage}%</Badge>
                        <Badge tone={rc.resultStatus === 'PASS' ? 'green' : 'amber'}>
                          Grade {rc.overallGrade} • {rc.resultStatus}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr><th className="py-2">Subject</th><th className="py-2">Theory</th><th className="py-2">Practical</th><th className="py-2">Total</th><th className="py-2">Grade</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(rc.summaryJson || []).map((s: any, idx: number) => (
                          <tr key={idx}>
                            <td className="py-2.5 font-medium text-slate-900">{s.subjectName}</td>
                            <td className="py-2.5">{s.theoryMarks}</td>
                            <td className="py-2.5">{s.practicalMarks}</td>
                            <td className="py-2.5 font-semibold">{s.totalMarks} / {s.maxMarks}</td>
                            <td className="py-2.5"><Badge tone="blue">{s.grade}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              ))
            )}

            <Card>
              <CardHeader><CardTitle>Teacher Remarks</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {results.remarks.length === 0 ? (
                  <EmptyState title="No remarks yet" />
                ) : (
                  results.remarks.map((rm: any) => (
                    <div key={rm.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{rm.teacher.fullName}</span>
                        <Badge tone="teal">{rm.category}</Badge>
                      </div>
                      <p className="mt-1 text-slate-600">{rm.remark}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'homework' && (
          <Card>
            <CardHeader><CardTitle>Class Homework &amp; Daily Diary</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {homework.length === 0 ? (
                <EmptyState title="No homework assigned" />
              ) : (
                homework.map((hw) => (
                  <div key={hw.id} className="rounded-lg border border-slate-100 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{hw.title}</p>
                        <p className="text-[11px] text-slate-500">{hw.subject.name} • {hw.teacher.fullName}</p>
                      </div>
                      <Badge tone="blue">Due {hw.dueDate.slice(0, 10)}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">{hw.description}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {tab === 'fees' && (
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Fee Demands &amp; Instalment Schedule</CardTitle>
                  <Badge tone="amber">TEST_MODE Gateway (HMAC Verified)</Badge>
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr><th className="py-2">Demand</th><th className="py-2">Title</th><th className="py-2">Due Date</th><th className="py-2">Total</th><th className="py-2">Paid</th><th className="py-2">Status</th><th className="py-2 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgers.map((l) => {
                      const rem = Math.max(0, Number(l.totalAmount) - Number(l.paidAmount));
                      return (
                        <tr key={l.id}>
                          <td className="py-3 font-mono text-[11px] text-slate-600">{l.demandCode}</td>
                          <td className="py-3 font-medium text-slate-900">{l.title}</td>
                          <td className="py-3">{l.dueDate.slice(0, 10)}</td>
                          <td className="py-3">{formatINR(l.totalAmount)}</td>
                          <td className="py-3">{formatINR(l.paidAmount)}</td>
                          <td className="py-3">
                            <Badge tone={l.status === 'PAID' ? 'green' : l.status === 'PARTIAL' ? 'blue' : 'amber'}>
                              {l.status}
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            {rem > 0 ? (
                              <Button
                                size="sm"
                                variant="teal"
                                disabled={payingLedgerId === l.id}
                                onClick={() => handleTestPayment(l)}
                              >
                                {payingLedgerId === l.id ? 'Verifying...' : `${t('parent.payNow')} (${formatINR(rem)})`}
                              </Button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Settled
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Official Immutable Receipts</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {receipts.length === 0 ? (
                  <EmptyState title="No receipts generated yet" />
                ) : (
                  receipts.map((rc) => (
                    <div key={rc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-xs">
                      <div>
                        <p className="font-mono font-semibold text-slate-900">{rc.receiptNumber}</p>
                        <p className="text-[11px] text-slate-500">
                          {rc.payment?.ledger?.title} • {new Date(rc.issuedAt).toLocaleDateString('en-IN')} • {rc.payment?.method}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-emerald-700">{formatINR(rc.payment?.amount)}</span>
                        <Badge tone="green">Verified</Badge>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'more' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Clock className="h-4 w-4" /> Weekly Timetable</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {timetable.map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                    <div>
                      <p className="font-semibold text-slate-900">{dayNames[slot.dayOfWeek]} • {slot.subject.name}</p>
                      <p className="text-[11px] text-slate-500">{slot.teacher.fullName} • {slot.room}</p>
                    </div>
                    <Badge tone={slot.isPractical ? 'teal' : 'slate'}>{slot.startTime}–{slot.endTime}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Bus className="h-4 w-4" /> Transport &amp; Achievements</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {studentDetail?.transportAllocations?.map((ta: any) => (
                    <div key={ta.id} className="rounded-lg bg-slate-50 p-3">
                      <p className="font-semibold text-slate-900">{ta.route.routeCode}: {ta.route.name}</p>
                      <p className="mt-1 text-slate-600">Pickup: {ta.pickupStop} • Vehicle: {ta.route.vehicleNo}</p>
                      <p className="text-[11px] text-slate-500">Driver: {ta.route.driverName} ({ta.route.driverPhone})</p>
                    </div>
                  ))}
                  {studentDetail?.achievements?.map((a: any) => (
                    <div key={a.id} className="rounded-lg border border-slate-100 p-3">
                      <p className="font-semibold text-slate-900">{a.title}</p>
                      <p className="text-[11px] text-slate-500">{a.level} • {a.category}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-4 w-4" /> Digital Document Locker &amp; Holidays</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {docs.map((d) => (
                    <div key={d.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                      <span>{d.title}</span>
                      <Badge tone="blue">{d.category}</Badge>
                    </div>
                  ))}
                  {holidays.map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5">
                      <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-slate-500" /> {h.title}</span>
                      <span className="text-slate-500">{h.date.slice(0, 10)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        <Modal open={leaveOpen} title={t('parent.applyLeave')} onClose={() => setLeaveOpen(false)}>
          <form onSubmit={handleApplyLeave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>From Date</Label><Input type="date" required value={leaveForm.fromDate} onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })} /></div>
              <div><Label>To Date</Label><Input type="date" required value={leaveForm.toDate} onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })} /></div>
            </div>
            <div><Label>Reason</Label><Textarea required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="State reason for absence..." /></div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setLeaveOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit">{t('common.submit')}</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
