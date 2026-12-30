'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, FlaskConical, GraduationCap, Library } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  StatCard,
  Textarea,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function StudentPortalPage() {
  const { user } = useApp();
  const [studentId, setStudentId] = useState('');
  const [student, setStudent] = useState<any>(null);
  const [attendance, setAttendance] = useState<any>(null);
  const [homework, setHomework] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [hscRecords, setHscRecords] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [submissionText, setSubmissionText] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    if (!user) return;
    if (user.studentId) {
      setStudentId(user.studentId);
    } else {
      apiFetch<any>('/people/students?pageSize=10')
        .then((res) => {
          const jr = res.data?.find((s: any) =>
            s.enrollments?.[0]?.division?.schoolClass?.level === 'JUNIOR_COLLEGE',
          );
          setStudentId(jr?.id || res.data?.[0]?.id || '');
        })
        .catch(() => {});
    }
  }, [user]);

  const loadAll = useCallback(async (sid: string) => {
    if (!sid) return;
    const [st, att, hw, asg, resList, bt, hsc, lib, rc] = await Promise.all([
      apiFetch(`/people/students/${sid}`),
      apiFetch(`/attendance/student/${sid}`),
      apiFetch(`/learning/homework?studentId=${sid}`),
      apiFetch('/learning/assignments'),
      apiFetch('/learning/resources'),
      apiFetch(`/academics/junior-college/batches?studentId=${sid}`),
      apiFetch(`/academics/junior-college/hsc-records?studentId=${sid}`),
      apiFetch('/operations/library/books'),
      apiFetch(`/exams/student/${sid}/report-cards`),
    ]);
    setStudent(st);
    setAttendance(att);
    setHomework(hw);
    setAssignments(asg);
    setResources(resList);
    setBatches(bt);
    setHscRecords(hsc);
    setBooks(lib);
    setResults(rc.reportCards || []);
  }, []);

  useEffect(() => {
    if (studentId) loadAll(studentId).catch(() => {});
  }, [studentId, loadAll]);

  const handleSubmitAssignment = async (assignmentId: string) => {
    const text = submissionText[assignmentId];
    if (!text?.trim()) return;
    await apiFetch(`/learning/assignments/${assignmentId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ studentId, contentText: text }),
    });
    showToast('Assignment submitted successfully.');
    loadAll(studentId);
  };

  const handleSubmitJournal = async (journalId: string) => {
    await apiFetch(`/academics/junior-college/journals/${journalId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'SUBMITTED' }),
    });
    showToast('Practical journal marked as submitted for lab certification.');
    loadAll(studentId);
  };

  const enr = student?.enrollments?.[0];

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}

        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Student &amp; Junior College Portal</h1>
          <p className="text-sm text-slate-500">
            {student ? `${student.fullName} • ${enr?.division?.schoolClass?.name ?? ''} Div ${enr?.division?.name ?? ''} • Roll ${enr?.rollNumber ?? '—'}` : 'Loading...'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Attendance" value={`${attendance?.summary?.percentage ?? 100}%`} tone="teal" icon={<GraduationCap className="h-4 w-4" />} />
          <StatCard label="Homework Due" value={homework.length} tone="blue" icon={<BookOpen className="h-4 w-4" />} />
          <StatCard label="Practical Batches" value={batches.length} tone="green" icon={<FlaskConical className="h-4 w-4" />} />
          <StatCard label="Library Catalog" value={books.length} tone="slate" icon={<Library className="h-4 w-4" />} />
        </div>

        {/* Junior College HSC Eligibility & Practicals */}
        {(hscRecords.length > 0 || batches.length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-[#0F766E]" />
                Junior College Hub — FYJC / SYJC Science &amp; HSC Eligibility
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {hscRecords.map((h) => (
                <div key={h.id} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                  <div><span className="text-slate-500">Stream &amp; Seat No</span><p className="font-semibold text-slate-900">{h.streamName} • {h.seatNumber || 'TBD'}</p></div>
                  <div className="sm:col-span-2"><span className="text-slate-500">Subject Combination</span><p className="font-semibold text-slate-900">{h.subjectCombination}</p></div>
                  <div><span className="text-slate-500">Eligibility</span><div className="mt-1"><Badge tone={h.isEligible ? 'green' : 'amber'}>{h.isEligible ? 'ELIGIBLE' : 'REVIEW'}</Badge></div></div>
                  <p className="text-slate-600 sm:col-span-4">{h.eligibilityRemarks}</p>
                </div>
              ))}

              {batches.map((b) => (
                <div key={b.id} className="space-y-2 rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{b.name} — {b.subject.name}</p>
                    <Badge tone="teal">{b.labRoom} • {b.timeSlot}</Badge>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {b.journals.map((j: any) => (
                      <div key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <p className="font-medium text-slate-800">Exp #{j.experimentNo}: {j.title}</p>
                          {j.remarks && <p className="text-[11px] text-slate-500">Remark: {j.remarks}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          {j.marks != null && <span className="font-semibold text-slate-700">{j.marks}/10</span>}
                          <Badge tone={j.status === 'CERTIFIED' ? 'green' : j.status === 'SUBMITTED' ? 'blue' : 'amber'}>
                            {j.status}
                          </Badge>
                          {j.status === 'PENDING' && (
                            <Button size="sm" variant="outline" onClick={() => handleSubmitJournal(j.id)}>
                              Submit Journal
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Homework &amp; Assignments</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs">
              {homework.map((hw) => (
                <div key={hw.id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{hw.title}</span>
                    <Badge tone="blue">Due {hw.dueDate.slice(0, 10)}</Badge>
                  </div>
                  <p className="mt-1 text-slate-600">{hw.description}</p>
                </div>
              ))}
              {assignments.map((asg) => {
                const sub = asg.submissions?.find((s: any) => s.studentId === studentId);
                return (
                  <div key={asg.id} className="space-y-2 rounded-lg border border-teal-200 bg-teal-50/40 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{asg.title} ({asg.maxMarks} marks)</span>
                      <Badge tone={sub ? 'green' : 'amber'}>{sub ? sub.status : 'DUE'}</Badge>
                    </div>
                    <p className="text-slate-600">{asg.instructions}</p>
                    {!sub && (
                      <div className="space-y-2">
                        <Textarea
                          placeholder="Write your submission notes or summary..."
                          value={submissionText[asg.id] || ''}
                          onChange={(e) => setSubmissionText({ ...submissionText, [asg.id]: e.target.value })}
                        />
                        <Button size="sm" variant="teal" onClick={() => handleSubmitAssignment(asg.id)}>
                          Submit Assignment
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader><CardTitle>Learning Materials</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {resources.length === 0 ? <EmptyState title="No resources yet" /> : resources.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                    <div>
                      <p className="font-semibold text-slate-900">{r.title}</p>
                      <p className="text-[11px] text-slate-500">{r.subject.name} • {r.resourceType}</p>
                    </div>
                    <a href={r.url} target="_blank" rel="noreferrer" className="font-medium text-[#1E3A5F] hover:underline">Open</a>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Published Results &amp; Library</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {results.map((rc) => (
                  <div key={rc.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
                    <span className="font-semibold text-slate-900">{rc.examination.name}</span>
                    <Badge tone="green">{rc.percentage}% ({rc.overallGrade})</Badge>
                  </div>
                ))}
                {books.map((bk) => (
                  <div key={bk.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{bk.title}</p>
                      <p className="text-[11px] text-slate-500">{bk.author} • {bk.shelfLocation}</p>
                    </div>
                    <Badge tone={bk.availableCopies > 0 ? 'green' : 'red'}>{bk.availableCopies}/{bk.totalCopies}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
