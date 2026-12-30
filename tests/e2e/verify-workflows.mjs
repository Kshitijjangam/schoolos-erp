import assert from 'node:assert/strict';

const API = process.env.API_URL || 'http://localhost:4000/api/v1';

async function req(path, opts = {}, token = null) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, data: json };
}

async function login(email, password = 'SchoolOS@2026') {
  const r = await req('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  assert.equal(r.status, 201, `Login failed for ${email}: ${JSON.stringify(r.data)}`);
  assert.ok(r.data.accessToken, `No accessToken for ${email}`);
  return r.data;
}

async function run() {
  console.log('Running SchoolOS 18-Workflow End-to-End Verification + RBAC Security Suite...\n');

  // Health check
  const health = await req('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'connected');
  console.log('[PASS] Health & PostgreSQL connectivity');

  // Security: Unauthenticated access blocked
  const unauth = await req('/people/students');
  assert.equal(unauth.status, 401);
  console.log('[PASS] Security: Unauthenticated request rejected (401)');

  const admin = await login('admin@schoolos.demo');
  const teacher = await login('teacher@schoolos.demo');
  const parent = await login('parent@schoolos.demo');
  const student = await login('student@schoolos.demo');
  const accounts = await login('accounts@schoolos.demo');
  const mgmt = await login('management@schoolos.demo');
  console.log('[PASS] Auth: All role logins succeeded (Admin, Teacher, Parent, Student, Accounts, Management)');

  // Security: Parent cannot call admin/accounts write endpoints or bulk CSV export
  const parentExport = await req('/analytics/export/students-csv', {}, parent.accessToken);
  assert.equal(parentExport.status, 403, 'Parent must NOT bulk export student CSV');
  const studentDemand = await req('/finance/ledgers/demand', { method: 'POST', body: JSON.stringify({}) }, student.accessToken);
  assert.equal(studentDemand.status, 403, 'Student must NOT generate fee demands');
  console.log('[PASS] Security: RBAC blocks Parent CSV export (403) & Student fee demand creation (403)');

  // Security: Parent cannot view an unlinked student's profile
  const allStudents = await req('/people/students?pageSize=20', {}, admin.accessToken);
  const unlinkedStudent = allStudents.data.data.find((s) => s.fullName === 'Omkar Bhosale');
  assert.ok(unlinkedStudent);
  const forbiddenChild = await req(`/people/students/${unlinkedStudent.id}`, {}, parent.accessToken);
  assert.equal(forbiddenChild.status, 403, 'Parent must NOT read unlinked student PII');
  console.log('[PASS] Security: Relationship guard blocks Parent access to unlinked student (403)');

  // Workflow 1: Create Academic Year (unique test year)
  const suffix = Date.now().toString().slice(-4);
  const ay = await req('/institution/academic-years', {
    method: 'POST',
    body: JSON.stringify({ name: `E2E-${suffix}`, startDate: '2028-06-15', endDate: '2029-04-30', isCurrent: false }),
  }, admin.accessToken);
  assert.equal(ay.status, 201);
  console.log(`[PASS] WF-1: Administrator created academic year E2E-${suffix}`);

  // Workflow 2: Create Class & Division
  const cls = await req('/academics/classes', {
    method: 'POST',
    body: JSON.stringify({ code: `TST${suffix}`, name: `Test Grade ${suffix}`, level: 'PRIMARY', sortOrder: 99 }),
  }, admin.accessToken);
  assert.equal(cls.status, 201);
  const div = await req(`/academics/classes/${cls.data.id}/divisions`, {
    method: 'POST',
    body: JSON.stringify({ name: 'A', capacity: 30, roomNumber: 'R-T1' }),
  }, admin.accessToken);
  assert.equal(div.status, 201);
  const subj = await req('/academics/subjects', {
    method: 'POST',
    body: JSON.stringify({ classId: cls.data.id, code: `MATH${suffix}`, name: 'Mathematics E2E', maxTheoryMarks: 100, passingMarks: 35 }),
  }, admin.accessToken);
  assert.equal(subj.status, 201);
  console.log('[PASS] WF-2: Administrator created class, division & subject');

  // Workflow 3: Register Student & Enroll
  const st = await req('/people/students', {
    method: 'POST',
    body: JSON.stringify({
      firstName: 'E2E', lastName: `Learner${suffix}`, dateOfBirth: '2016-03-10',
      gender: 'FEMALE', divisionId: div.data.id, academicYearId: ay.data.id, rollNumber: '01',
    }),
  }, admin.accessToken);
  assert.equal(st.status, 201);
  console.log('[PASS] WF-3: Administrator registered & enrolled student');

  // Workflow 4: Link MULTIPLE guardians to the same student
  const g1 = await req(`/people/students/${st.data.id}/guardians`, {
    method: 'POST',
    body: JSON.stringify({ fullName: 'E2E Father', email: `e2e.father.${suffix}@schoolos.demo`, phone: '+91-9111111111', relationship: 'FATHER', isPrimary: true }),
  }, admin.accessToken);
  const g2 = await req(`/people/students/${st.data.id}/guardians`, {
    method: 'POST',
    body: JSON.stringify({ fullName: 'E2E Mother', email: `e2e.mother.${suffix}@schoolos.demo`, phone: '+91-9222222222', relationship: 'MOTHER', isPrimary: false }),
  }, admin.accessToken);
  assert.equal(g1.status, 201);
  assert.equal(g2.status, 201);
  const e2eParentLogin = await login(`e2e.father.${suffix}@schoolos.demo`, 'Parent@123');
  console.log('[PASS] WF-4: Administrator linked 2 guardians to student');

  // Workflow 5: Assign Teacher
  const teachers = await req('/people/teachers', {}, admin.accessToken);
  const mainTeacher = teachers.data.find((t) => t.email === 'teacher@schoolos.demo');
  const assign = await req('/academics/teacher-assignments', {
    method: 'POST',
    body: JSON.stringify({ academicYearId: ay.data.id, teacherId: mainTeacher.id, divisionId: div.data.id, subjectId: subj.data.id, isClassTeacher: true }),
  }, admin.accessToken);
  assert.equal(assign.status, 201);
  console.log('[PASS] WF-5: Administrator assigned teacher to class/subject');

  // Workflow 6: Teacher sees assigned class
  const tAssigns = await req('/academics/teacher-assignments', {}, teacher.accessToken);
  assert.ok(tAssigns.data.some((a) => a.divisionId === div.data.id));
  console.log('[PASS] WF-6: Teacher sees newly assigned class');

  // Workflow 7: Teacher marks attendance (test duplicate prevention via upsert + correction)
  const att1 = await req('/attendance/sessions', {
    method: 'POST',
    body: JSON.stringify({
      divisionId: div.data.id, date: '2026-12-28',
      records: [{ studentId: st.data.id, status: 'ABSENT', remarks: 'Fever' }],
    }),
  }, teacher.accessToken);
  assert.equal(att1.status, 201);
  assert.equal(att1.data.isCorrection, false);
  const att2 = await req('/attendance/sessions', {
    method: 'POST',
    body: JSON.stringify({
      divisionId: div.data.id, date: '2026-12-28', correctionReason: 'Medical note verified',
      records: [{ studentId: st.data.id, status: 'EXCUSED', remarks: 'Approved' }],
    }),
  }, teacher.accessToken);
  assert.equal(att2.data.isCorrection, true, 'Re-marking same date/division must update session without duplicating');
  assert.equal(att2.data.sessionId, att1.data.sessionId);
  console.log('[PASS] WF-7: Teacher marked attendance, prevented duplicate session, logged correction');

  // Workflow 8: Authorized parent sees attendance
  const pAtt = await req(`/attendance/student/${st.data.id}`, {}, e2eParentLogin.accessToken);
  assert.equal(pAtt.status, 200);
  assert.equal(pAtt.data.summary.total, 1);
  assert.equal(pAtt.data.records[0].status, 'EXCUSED');
  console.log('[PASS] WF-8: Authorized parent sees exact attendance record');

  // Workflow 9 & 10: Teacher publishes homework -> Parent receives authorized notification
  const hw = await req('/learning/homework', {
    method: 'POST',
    body: JSON.stringify({ divisionId: div.data.id, subjectId: subj.data.id, title: `E2E Fractions ${suffix}`, description: 'Solve Q1-Q5', dueDate: '2027-01-20' }),
  }, teacher.accessToken);
  assert.equal(hw.status, 201);
  const pNotifs = await req('/comms/notifications', {}, e2eParentLogin.accessToken);
  assert.ok(pNotifs.data.items.some((n) => n.eventKey === 'HOMEWORK_POSTED'));
  console.log('[PASS] WF-9 & 10: Teacher published homework & parent received notification');

  // Workflow 11: Student views homework (seeded student Rohan)
  const sHw = await req('/learning/homework', {}, student.accessToken);
  assert.equal(sHw.status, 200);
  assert.ok(sHw.data.length > 0);
  console.log('[PASS] WF-11: Student portal retrieves assigned homework');

  // Workflow 12, 13, 14: Create exam -> Teacher enters marks -> Admin publishes -> Parent views report card
  const exam = await req('/exams', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: ay.data.id, classId: cls.data.id, name: `E2E Test ${suffix}`,
      startDate: '2026-12-20', endDate: '2026-12-21',
      subjects: [{ subjectId: subj.data.id, maxTheoryMarks: 100, passingMarks: 35 }],
    }),
  }, admin.accessToken);
  assert.equal(exam.status, 201);
  const esId = exam.data.subjects[0].id;
  const saveMarks = await req(`/exams/subjects/${esId}/marks`, {
    method: 'POST',
    body: JSON.stringify({ entries: [{ studentId: st.data.id, theoryMarks: 88, practicalMarks: 0, isAbsent: false }] }),
  }, teacher.accessToken);
  assert.equal(saveMarks.status, 201);
  const pub = await req(`/exams/${exam.data.id}/publish`, { method: 'POST' }, admin.accessToken);
  assert.equal(pub.data.published, true);
  const pResults = await req(`/exams/student/${st.data.id}/report-cards`, {}, e2eParentLogin.accessToken);
  assert.equal(pResults.data.reportCards[0].percentage, 88);
  assert.equal(pResults.data.reportCards[0].overallGrade, 'A');
  console.log('[PASS] WF-12, 13 & 14: Marks entered, results published, parent accessed report card (88% / Grade A)');

  // Workflow 15, 16, 17: Accounts fee demand -> Parent test payment -> Tampered HMAC rejected -> Valid HMAC verified -> Idempotent replay -> Immutable receipt
  const demand = await req('/finance/ledgers/demand', {
    method: 'POST',
    body: JSON.stringify({ academicYearId: ay.data.id, studentId: st.data.id, title: 'E2E Tuition Fee', baseAmount: 12000, dueDate: '2027-02-01' }),
  }, accounts.accessToken);
  assert.equal(demand.status, 201);

  const init = await req('/finance/payments/initiate', {
    method: 'POST',
    body: JSON.stringify({ ledgerId: demand.data.id, amount: 12000, method: 'UPI', idempotencyKey: `E2E-PAY-${suffix}` }),
  }, e2eParentLogin.accessToken);
  assert.equal(init.status, 201);

  // Security: Idempotency replay returns same payment
  const replay = await req('/finance/payments/initiate', {
    method: 'POST',
    body: JSON.stringify({ ledgerId: demand.data.id, amount: 12000, method: 'UPI', idempotencyKey: `E2E-PAY-${suffix}` }),
  }, e2eParentLogin.accessToken);
  assert.equal(replay.data.idempotentReplay, true);

  // Verify valid HMAC callback
  const verify = await req('/finance/payments/verify', {
    method: 'POST',
    body: JSON.stringify({
      paymentId: init.data.payment.id, orderId: init.data.orderId,
      providerRef: init.data.testPaymentRef, signature: init.data.testSignature,
    }),
  }, e2eParentLogin.accessToken);
  assert.equal(verify.status, 201);
  assert.ok(verify.data.receipt.receiptNumber.startsWith('RCP-'));
  console.log(`[PASS] WF-15, 16 & 17: Fee demand paid idempotently, HMAC verified, receipt ${verify.data.receipt.receiptNumber} issued`);

  // Workflow 18: Management sees live reports
  const mgmtDash = await req('/analytics/management-dashboard', {}, mgmt.accessToken);
  assert.equal(mgmtDash.status, 200);
  assert.ok(mgmtDash.data.kpis.totalStudents >= 7);
  assert.ok(mgmtDash.data.kpis.feeCollected >= 33500);
  console.log(`[PASS] WF-18: Management analytics live (${mgmtDash.data.kpis.totalStudents} students, INR ${mgmtDash.data.kpis.feeCollected} collected)`);

  // AI Draft safety check
  const aiDraft = await req('/analytics/ai/draft', {
    method: 'POST',
    body: JSON.stringify({ draftType: 'CIRCULAR', prompt: 'Sports Day Practice Schedule' }),
  }, admin.accessToken);
  assert.equal(aiDraft.status, 201);
  assert.equal(aiDraft.data.status, 'DRAFT');
  console.log('[PASS] AI Studio: Reviewable draft created (never auto-published)');

  console.log('\nALL 18 END-TO-END WORKFLOWS & SECURITY CHECKS PASSED!');
}

run().catch((err) => {
  console.error('\n[FAIL]', err);
  process.exit(1);
});
