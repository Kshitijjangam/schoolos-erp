'use client';

import React, { useEffect, useState } from 'react';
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
  Select,
  Textarea,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function TeacherPortalPage() {
  const { t } = useApp();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [selectedDiv, setSelectedDiv] = useState('');
  const [selectedSub, setSelectedSub] = useState('');
  const [tab, setTab] = useState<'attendance' | 'homework' | 'marks'>('attendance');

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<any[]>([]);
  const [correctionReason, setCorrectionReason] = useState('');
  const [hwForm, setHwForm] = useState({ title: '', description: '', dueDate: '2027-01-12' });

  const [exams, setExams] = useState<any[]>([]);
  const [selectedExamSub, setSelectedExamSub] = useState('');
  const [marksRows, setMarksRows] = useState<any[]>([]);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  useEffect(() => {
    apiFetch<any[]>('/academics/teacher-assignments')
      .then((list) => {
        setAssignments(list);
        if (list[0]) {
          setSelectedDiv(list[0].divisionId);
          setSelectedSub(list[0].subjectId);
        }
      })
      .catch(() => {});
    apiFetch<any[]>('/exams').then(setExams).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedDiv) return;
    apiFetch<any>(`/attendance/roster/${selectedDiv}?date=${date}`)
      .then((res) => setRoster(res.roster || []))
      .catch(() => {});
  }, [selectedDiv, date]);

  const handleSaveAttendance = async () => {
    const res = await apiFetch<any>('/attendance/sessions', {
      method: 'POST',
      body: JSON.stringify({
        divisionId: selectedDiv,
        date,
        sessionType: 'DAILY',
        subjectKey: 'DAILY',
        correctionReason: correctionReason || undefined,
        records: roster.map((r) => ({ studentId: r.studentId, status: r.status, remarks: r.remarks })),
      }),
    });
    showToast(
      `Attendance ${res.isCorrection ? 'updated (audited)' : 'saved'} for ${res.date}. Present: ${res.summary.PRESENT || 0}, Absent: ${res.summary.ABSENT || 0}, Late: ${res.summary.LATE || 0}. Guardian alerts dispatched.`,
    );
  };

  const handlePublishHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/learning/homework', {
      method: 'POST',
      body: JSON.stringify({ divisionId: selectedDiv, subjectId: selectedSub, ...hwForm }),
    });
    setHwForm({ title: '', description: '', dueDate: '2027-01-12' });
    showToast('Homework published and guardians/students notified.');
  };

  const loadMarksSheet = async (examId: string, examSubjectId: string) => {
    setSelectedExamSub(examSubjectId);
    const res = await apiFetch<any>(`/exams/${examId}/subjects/${examSubjectId}/marks`);
    setMarksRows(res.rows || []);
  };

  const handleSaveMarks = async () => {
    if (!selectedExamSub) return;
    const res = await apiFetch<any>(`/exams/subjects/${selectedExamSub}/marks`, {
      method: 'POST',
      body: JSON.stringify({ entries: marksRows }),
    });
    showToast(`Saved ${res.savedCount} student mark entries.`);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}

        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{t('teacher.title')}</h1>
          <p className="text-sm text-slate-500">Assigned classes, daily attendance register, homework, and marks entry</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['attendance', 'homework', 'marks'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium ${tab === k ? 'bg-[#1E3A5F] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}
            >
              {t(`teacher.${k}`)}
            </button>
          ))}
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 pt-5">
            <div className="min-w-[240px] flex-1">
              <Label>Assigned Class &amp; Subject</Label>
              <Select
                value={`${selectedDiv}|${selectedSub}`}
                onChange={(e) => {
                  const [d, s] = e.target.value.split('|');
                  setSelectedDiv(d);
                  setSelectedSub(s);
                }}
              >
                {assignments.map((a) => (
                  <option key={a.id} value={`${a.divisionId}|${a.subjectId}`}>
                    {a.division.schoolClass.name} — Div {a.division.name} • {a.subject.name}
                  </option>
                ))}
              </Select>
            </div>
            {tab === 'attendance' && (
              <div>
                <Label>Date</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            )}
          </CardContent>
        </Card>

        {tab === 'attendance' && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Daily Attendance Register ({roster.length} Students)</CardTitle>
                <Button variant="teal" size="sm" onClick={handleSaveAttendance}>
                  {t('teacher.saveAttendance')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {roster.length === 0 ? (
                <EmptyState title="No enrolled students found in this division" />
              ) : (
                <div className="divide-y divide-slate-100">
                  {roster.map((st, idx) => (
                    <div key={st.studentId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {st.rollNumber ? `${st.rollNumber}. ` : ''}{st.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">{st.admissionNo}</p>
                      </div>
                      <div className="flex gap-1.5">
                        {(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const).map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => {
                              const next = [...roster];
                              next[idx] = { ...next[idx], status };
                              setRoster(next);
                            }}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              st.status === status
                                ? status === 'PRESENT'
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : status === 'ABSENT'
                                  ? 'border-red-600 bg-red-600 text-white'
                                  : 'border-amber-600 bg-amber-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div>
                <Label>{t('teacher.correctionNote')}</Label>
                <Input
                  placeholder="Optional reason logged in audit trail if correcting an existing session..."
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {tab === 'homework' && (
          <Card>
            <CardHeader><CardTitle>{t('teacher.homework')}</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handlePublishHomework} className="max-w-xl space-y-4">
                <div><Label>Title</Label><Input required value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} placeholder="e.g. Chapter 5 Quadratic Equations Exercise" /></div>
                <div><Label>Instructions</Label><Textarea required value={hwForm.description} onChange={(e) => setHwForm({ ...hwForm, description: e.target.value })} /></div>
                <div><Label>Due Date</Label><Input type="date" required value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} /></div>
                <Button type="submit">Publish &amp; Notify Parents</Button>
              </form>
            </CardContent>
          </Card>
        )}

        {tab === 'marks' && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Examination Marks Entry</CardTitle>
                {marksRows.length > 0 && (
                  <Button size="sm" variant="teal" onClick={handleSaveMarks}>Save Marks Sheet</Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {exams.flatMap((ex) =>
                  ex.subjects.map((es: any) => (
                    <button
                      key={es.id}
                      onClick={() => loadMarksSheet(ex.id, es.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        selectedExamSub === es.id ? 'border-[#1E3A5F] bg-[#1E3A5F]/10 text-[#1E3A5F]' : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {ex.name} — {es.subject.name}
                    </button>
                  )),
                )}
              </div>
              {marksRows.length > 0 && (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr><th className="py-2">Student</th><th className="py-2">Theory</th><th className="py-2">Practical</th><th className="py-2">Grade</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {marksRows.map((row, idx) => (
                      <tr key={row.studentId}>
                        <td className="py-2.5 font-medium text-slate-900">{row.fullName}</td>
                        <td className="py-2.5 w-28">
                          <Input
                            type="number"
                            value={row.theoryMarks}
                            onChange={(e) => {
                              const next = [...marksRows];
                              next[idx] = { ...next[idx], theoryMarks: Number(e.target.value) };
                              setMarksRows(next);
                            }}
                          />
                        </td>
                        <td className="py-2.5 w-28">
                          <Input
                            type="number"
                            value={row.practicalMarks}
                            onChange={(e) => {
                              const next = [...marksRows];
                              next[idx] = { ...next[idx], practicalMarks: Number(e.target.value) };
                              setMarksRows(next);
                            }}
                          />
                        </td>
                        <td className="py-2.5"><Badge tone="blue">{row.grade || '—'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
