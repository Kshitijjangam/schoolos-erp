'use client';

import React, { useEffect, useState } from 'react';
import { Download, Plus } from 'lucide-react';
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
} from '@/components/ui';
import { apiFetch } from '@/lib/api';

type Tab = 'students' | 'admissions' | 'academics' | 'staff' | 'exams' | 'operations' | 'privacy' | 'audit' | 'settings';

export default function AdminErpPage() {
  const [tab, setTab] = useState<Tab>('students');
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [years, setYears] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [routes, setRoutes] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [certs, setCerts] = useState<any[]>([]);
  const [consents, setConsents] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [instConfig, setInstConfig] = useState<any>(null);
  const [toast, setToast] = useState('');

  const [newStudentOpen, setNewStudentOpen] = useState(false);
  const [stForm, setStForm] = useState({ firstName: '', lastName: '', dateOfBirth: '2014-05-10', gender: 'MALE', divisionId: '', emergencyPhone: '+91-9000009999' });
  const [guardianModal, setGuardianModal] = useState<any>(null);
  const [gForm, setGForm] = useState({ fullName: '', email: '', phone: '', relationship: 'MOTHER' });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadTab = async (t: Tab) => {
    if (t === 'students') {
      const [s, c, y] = await Promise.all([
        apiFetch(`/people/students?pageSize=50&search=${encodeURIComponent(search)}`),
        apiFetch('/academics/classes'),
        apiFetch('/institution/academic-years'),
      ]);
      setStudents(s.data || []);
      setClasses(c);
      setYears(y);
    } else if (t === 'admissions') {
      const r = await apiFetch('/people/admissions');
      setAdmissions(r.data || []);
    } else if (t === 'academics') {
      const [c, y] = await Promise.all([apiFetch('/academics/classes'), apiFetch('/institution/academic-years')]);
      setClasses(c);
      setYears(y);
    } else if (t === 'staff') {
      setTeachers(await apiFetch('/people/teachers'));
    } else if (t === 'exams') {
      setExams(await apiFetch('/exams'));
    } else if (t === 'operations') {
      const [b, r, i, ce] = await Promise.all([
        apiFetch('/operations/library/books'),
        apiFetch('/operations/transport/routes'),
        apiFetch('/operations/inventory'),
        apiFetch('/operations/certificates'),
      ]);
      setBooks(b);
      setRoutes(r);
      setInventory(i);
      setCerts(ce);
    } else if (t === 'privacy') {
      setConsents(await apiFetch('/people/consents'));
    } else if (t === 'audit') {
      setAuditLogs(await apiFetch('/analytics/audit-logs'));
    } else if (t === 'settings') {
      setInstConfig(await apiFetch('/institution/config'));
    }
  };

  useEffect(() => {
    loadTab(tab).catch(() => {});
  }, [tab]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentYear = years.find((y) => y.isCurrent) || years[0];
    await apiFetch('/people/students', {
      method: 'POST',
      body: JSON.stringify({ ...stForm, academicYearId: currentYear?.id }),
    });
    setNewStudentOpen(false);
    setStForm({ firstName: '', lastName: '', dateOfBirth: '2014-05-10', gender: 'MALE', divisionId: '', emergencyPhone: '+91-9000009999' });
    showToast('Student registered and default DPDP consent notice created.');
    loadTab('students');
  };

  const handleLinkGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/people/students/${guardianModal.id}/guardians`, {
      method: 'POST',
      body: JSON.stringify(gForm),
    });
    setGuardianModal(null);
    setGForm({ fullName: '', email: '', phone: '', relationship: 'MOTHER' });
    showToast('Guardian linked to student successfully.');
    loadTab('students');
  };

  const handleExportCsv = async () => {
    const csv = await apiFetch<string>('/analytics/export/students-csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'schoolos-students.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Student CSV exported and audit-logged.');
  };

  const handlePublishResult = async (examId: string) => {
    const res = await apiFetch<any>(`/exams/${examId}/publish`, { method: 'POST' });
    showToast(`Published results (${res.reportCardsGenerated} report cards generated & guardians notified).`);
    loadTab('exams');
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/institution/config', { method: 'PATCH', body: JSON.stringify(instConfig) });
    showToast('Institution branding & configuration saved.');
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'students', label: 'Students & Guardians' },
    { id: 'admissions', label: 'Admissions' },
    { id: 'academics', label: 'Classes & Years' },
    { id: 'staff', label: 'Teachers' },
    { id: 'exams', label: 'Examinations' },
    { id: 'operations', label: 'Operations' },
    { id: 'privacy', label: 'DPDP Privacy' },
    { id: 'audit', label: 'Audit Logs' },
    { id: 'settings', label: 'Institution Config' },
  ];

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">{toast}</div>
        )}
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Administration ERP</h1>
          <p className="text-sm text-slate-500">Institutional master records, governance, privacy compliance, and operations</p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`shrink-0 rounded-lg px-3 py-2 text-xs font-medium ${tab === item.id ? 'bg-[#1E3A5F] text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'students' && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Student Directory ({students.length})</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="w-48"
                    placeholder="Search name / admission no..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadTab('students')}
                  />
                  <Button size="sm" variant="outline" onClick={handleExportCsv}>
                    <Download className="h-3.5 w-3.5" /> CSV
                  </Button>
                  <Button size="sm" onClick={() => setNewStudentOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> Register Student
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2">Admission No</th><th className="py-2">Student Name</th><th className="py-2">Class / Div</th><th className="py-2">Guardians</th><th className="py-2 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st) => {
                    const e = st.enrollments?.[0];
                    return (
                      <tr key={st.id}>
                        <td className="py-2.5 font-mono text-[11px]">{st.admissionNo}</td>
                        <td className="py-2.5 font-semibold text-slate-900">{st.fullName}</td>
                        <td className="py-2.5">{e ? `${e.division.schoolClass.name} — ${e.division.name}` : 'Unassigned'}</td>
                        <td className="py-2.5">{st.parents?.map((p: any) => p.parent.fullName).join(', ') || 'None'}</td>
                        <td className="py-2.5 text-right">
                          <Button size="sm" variant="outline" onClick={() => setGuardianModal(st)}>Link Guardian</Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {tab === 'admissions' && (
          <Card>
            <CardHeader><CardTitle>Admissions Pipeline</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2">App No</th><th className="py-2">Applicant</th><th className="py-2">Guardian</th><th className="py-2">Previous School</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admissions.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 font-mono text-[11px]">{a.applicationNo}</td>
                      <td className="py-2.5 font-semibold text-slate-900">{a.studentName}</td>
                      <td className="py-2.5">{a.guardianName} ({a.guardianPhone})</td>
                      <td className="py-2.5">{a.previousSchool || '—'}</td>
                      <td className="py-2.5"><Badge tone={a.status === 'APPROVED' ? 'green' : 'blue'}>{a.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {tab === 'academics' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Academic Years</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {years.map((y) => (
                  <div key={y.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                    <div>
                      <p className="font-semibold text-slate-900">{y.name}</p>
                      <p className="text-[11px] text-slate-500">{y.startDate.slice(0, 10)} → {y.endDate.slice(0, 10)}</p>
                    </div>
                    <Badge tone={y.isCurrent ? 'green' : 'slate'}>{y.isCurrent ? 'CURRENT' : 'ARCHIVED'}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>School &amp; Junior College Structure</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {classes.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-100 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <Badge tone={c.level === 'JUNIOR_COLLEGE' ? 'teal' : 'slate'}>{c.level}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Divisions: {c.divisions.map((d: any) => `${d.name} (${d._count.enrollments})`).join(', ')} • Subjects: {c.subjects.length}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'staff' && (
          <Card>
            <CardHeader><CardTitle>Faculty Directory</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2">Code</th><th className="py-2">Name</th><th className="py-2">Department</th><th className="py-2">Qualification</th><th className="py-2">Assignments</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers.map((tc) => (
                    <tr key={tc.id}>
                      <td className="py-2.5 font-mono text-[11px]">{tc.employeeCode}</td>
                      <td className="py-2.5 font-semibold text-slate-900">{tc.fullName}</td>
                      <td className="py-2.5">{tc.department}</td>
                      <td className="py-2.5">{tc.qualification}</td>
                      <td className="py-2.5">{tc.assignments?.length || 0} class/subject</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {tab === 'exams' && (
          <Card>
            <CardHeader><CardTitle>Examinations &amp; Result Publishing</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs">
              {exams.map((ex) => (
                <div key={ex.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{ex.name} — {ex.schoolClass.name}</p>
                    <p className="text-[11px] text-slate-500">{ex.startDate.slice(0, 10)} to {ex.endDate.slice(0, 10)} • {ex.subjects.length} subjects • {ex._count.reportCards} report cards</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={ex.status === 'PUBLISHED' ? 'green' : 'amber'}>{ex.status}</Badge>
                    <Button size="sm" variant="teal" onClick={() => handlePublishResult(ex.id)}>
                      {ex.status === 'PUBLISHED' ? 'Re-publish' : 'Publish Results'}
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === 'operations' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Library &amp; Inventory</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-xs">
                {books.map((b) => (
                  <div key={b.id} className="flex justify-between rounded-lg border border-slate-100 p-2.5">
                    <span><strong>{b.title}</strong> — {b.author}</span>
                    <Badge tone="green">{b.availableCopies}/{b.totalCopies}</Badge>
                  </div>
                ))}
                {inventory.map((it) => (
                  <div key={it.id} className="flex justify-between rounded-lg bg-slate-50 p-2.5">
                    <span>{it.name} ({it.sku})</span>
                    <Badge tone={it.quantity <= it.minThreshold ? 'red' : 'slate'}>{it.quantity} {it.unit}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Transport Routes &amp; Certificates</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-xs">
                {routes.map((rt) => (
                  <div key={rt.id} className="rounded-lg border border-slate-100 p-3">
                    <p className="font-semibold text-slate-900">{rt.routeCode}: {rt.name}</p>
                    <p className="text-[11px] text-slate-500">{rt.vehicleNo} • Driver {rt.driverName} • {rt.allocations.length} students</p>
                  </div>
                ))}
                {certs.map((ce) => (
                  <div key={ce.id} className="flex justify-between rounded-lg bg-slate-50 p-2.5">
                    <span>{ce.certificateNo} — {ce.student.fullName} ({ce.certificateType})</span>
                    <Badge tone={ce.status === 'ISSUED' ? 'green' : 'amber'}>{ce.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'privacy' && (
          <Card>
            <CardHeader><CardTitle>DPDP Act 2023 Verifiable Parental Consent Registry</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2">Student</th><th className="py-2">Purpose</th><th className="py-2">Notice</th><th className="py-2">Verification</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consents.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 font-medium">{c.student?.fullName}</td>
                      <td className="py-2.5">{c.purpose}</td>
                      <td className="py-2.5 font-mono text-[11px]">{c.noticeVersion}</td>
                      <td className="py-2.5">{c.verificationType}</td>
                      <td className="py-2.5"><Badge tone={c.status === 'GRANTED' ? 'green' : 'amber'}>{c.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {tab === 'audit' && (
          <Card>
            <CardHeader><CardTitle>Immutable Security &amp; Operations Audit Log</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2">Timestamp</th><th className="py-2">Actor</th><th className="py-2">Action</th><th className="py-2">Entity</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 font-mono text-[11px] text-slate-500">{new Date(log.createdAt).toLocaleString('en-IN')}</td>
                      <td className="py-2">{log.actor?.fullName || 'System'}</td>
                      <td className="py-2"><Badge tone="blue">{log.action}</Badge></td>
                      <td className="py-2 font-mono text-[11px]">{log.entityType}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {tab === 'settings' && instConfig && (
          <Card>
            <CardHeader><CardTitle>White-Label Institution Configuration</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSaveConfig} className="max-w-xl space-y-4">
                <div><Label>Institution Name</Label><Input value={instConfig.name || ''} onChange={(e) => setInstConfig({ ...instConfig, name: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Short Name</Label><Input value={instConfig.shortName || ''} onChange={(e) => setInstConfig({ ...instConfig, shortName: e.target.value })} /></div>
                  <div><Label>Board</Label><Input value={instConfig.board || ''} onChange={(e) => setInstConfig({ ...instConfig, board: e.target.value })} /></div>
                </div>
                <div><Label>Address</Label><Input value={instConfig.address || ''} onChange={(e) => setInstConfig({ ...instConfig, address: e.target.value })} /></div>
                <Button type="submit">Save Configuration</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Modal open={newStudentOpen} title="Register New Student" onClose={() => setNewStudentOpen(false)}>
          <form onSubmit={handleCreateStudent} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>First Name</Label><Input required value={stForm.firstName} onChange={(e) => setStForm({ ...stForm, firstName: e.target.value })} /></div>
              <div><Label>Last Name</Label><Input required value={stForm.lastName} onChange={(e) => setStForm({ ...stForm, lastName: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Date of Birth</Label><Input type="date" required value={stForm.dateOfBirth} onChange={(e) => setStForm({ ...stForm, dateOfBirth: e.target.value })} /></div>
              <div><Label>Gender</Label><Select value={stForm.gender} onChange={(e) => setStForm({ ...stForm, gender: e.target.value })}><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></Select></div>
            </div>
            <div>
              <Label>Class &amp; Division</Label>
              <Select value={stForm.divisionId} onChange={(e) => setStForm({ ...stForm, divisionId: e.target.value })}>
                <option value="">Select division...</option>
                {classes.flatMap((c) => c.divisions.map((d: any) => <option key={d.id} value={d.id}>{c.name} — Div {d.name}</option>))}
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setNewStudentOpen(false)}>Cancel</Button>
              <Button type="submit">Register Student</Button>
            </div>
          </form>
        </Modal>

        <Modal open={Boolean(guardianModal)} title={`Link Guardian — ${guardianModal?.fullName ?? ''}`} onClose={() => setGuardianModal(null)}>
          <form onSubmit={handleLinkGuardian} className="space-y-3">
            <div><Label>Guardian Full Name</Label><Input required value={gForm.fullName} onChange={(e) => setGForm({ ...gForm, fullName: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input type="email" required value={gForm.email} onChange={(e) => setGForm({ ...gForm, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input required value={gForm.phone} onChange={(e) => setGForm({ ...gForm, phone: e.target.value })} /></div>
            </div>
            <div><Label>Relationship</Label><Select value={gForm.relationship} onChange={(e) => setGForm({ ...gForm, relationship: e.target.value })}><option value="FATHER">Father</option><option value="MOTHER">Mother</option><option value="LEGAL_GUARDIAN">Legal Guardian</option></Select></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setGuardianModal(null)}>Cancel</Button>
              <Button type="submit">Link Guardian</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
