import 'dotenv/config';
import { PrismaClient, RoleCode } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ALL_PERMISSIONS: { code: string; module: string }[] = [
  { code: 'institution.read', module: 'institution' },
  { code: 'institution.write', module: 'institution' },
  { code: 'super_admin.all', module: 'platform' },
  { code: 'students.read', module: 'people' },
  { code: 'students.write', module: 'people' },
  { code: 'students.export', module: 'people' },
  { code: 'parents.read', module: 'people' },
  { code: 'parents.write', module: 'people' },
  { code: 'teachers.read', module: 'people' },
  { code: 'teachers.write', module: 'people' },
  { code: 'academics.read', module: 'academics' },
  { code: 'academics.write', module: 'academics' },
  { code: 'attendance.read', module: 'attendance' },
  { code: 'attendance.mark', module: 'attendance' },
  { code: 'leave.apply', module: 'attendance' },
  { code: 'leave.approve', module: 'attendance' },
  { code: 'exams.read', module: 'exams' },
  { code: 'exams.write', module: 'exams' },
  { code: 'marks.enter', module: 'exams' },
  { code: 'results.publish', module: 'exams' },
  { code: 'homework.read', module: 'learning' },
  { code: 'homework.write', module: 'learning' },
  { code: 'homework.submit', module: 'learning' },
  { code: 'fees.read', module: 'finance' },
  { code: 'fees.write', module: 'finance' },
  { code: 'payments.initiate', module: 'finance' },
  { code: 'payments.reconcile', module: 'finance' },
  { code: 'refunds.approve', module: 'finance' },
  { code: 'comms.read', module: 'comms' },
  { code: 'comms.write', module: 'comms' },
  { code: 'announcements.publish', module: 'comms' },
  { code: 'operations.read', module: 'operations' },
  { code: 'operations.write', module: 'operations' },
  { code: 'reports.read', module: 'analytics' },
  { code: 'reports.export', module: 'analytics' },
  { code: 'audit.read', module: 'security' },
  { code: 'consent.manage', module: 'privacy' },
  { code: 'ai.draft', module: 'ai' },
  { code: 'ai.review', module: 'ai' },
];

const ROLE_PERMS: Record<RoleCode, string[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS.map((p) => p.code),
  MANAGEMENT: [
    'institution.read', 'students.read', 'parents.read', 'teachers.read', 'academics.read',
    'attendance.read', 'exams.read', 'fees.read', 'comms.read', 'comms.write',
    'announcements.publish', 'operations.read', 'reports.read', 'reports.export', 'audit.read',
    'consent.manage', 'ai.draft', 'ai.review',
  ],
  PRINCIPAL: [
    'institution.read', 'institution.write', 'students.read', 'students.write', 'students.export',
    'parents.read', 'teachers.read', 'teachers.write', 'academics.read', 'academics.write',
    'attendance.read', 'attendance.mark', 'leave.approve', 'exams.read', 'exams.write',
    'marks.enter', 'results.publish', 'homework.read', 'fees.read', 'comms.read', 'comms.write',
    'announcements.publish', 'operations.read', 'operations.write', 'reports.read',
    'reports.export', 'audit.read', 'consent.manage', 'ai.draft', 'ai.review',
  ],
  ADMIN: [
    'institution.read', 'institution.write', 'students.read', 'students.write', 'students.export',
    'parents.read', 'parents.write', 'teachers.read', 'teachers.write', 'academics.read',
    'academics.write', 'attendance.read', 'attendance.mark', 'leave.approve', 'exams.read',
    'exams.write', 'results.publish', 'homework.read', 'fees.read', 'comms.read', 'comms.write',
    'announcements.publish', 'operations.read', 'operations.write', 'reports.read', 'audit.read',
    'consent.manage', 'ai.draft', 'ai.review',
  ],
  ACCOUNTS: [
    'institution.read', 'students.read', 'parents.read', 'fees.read', 'fees.write',
    'payments.initiate', 'payments.reconcile', 'refunds.approve', 'reports.read', 'reports.export',
    'comms.read', 'comms.write',
  ],
  TEACHER: [
    'institution.read', 'students.read', 'academics.read', 'attendance.read', 'attendance.mark',
    'leave.apply', 'leave.approve', 'exams.read', 'marks.enter', 'homework.read', 'homework.write',
    'comms.read', 'comms.write', 'operations.read', 'ai.draft',
  ],
  PARENT: [
    'institution.read', 'students.read', 'academics.read', 'attendance.read', 'leave.apply',
    'exams.read', 'homework.read', 'fees.read', 'payments.initiate', 'comms.read', 'comms.write',
    'operations.read',
  ],
  STUDENT: [
    'institution.read', 'academics.read', 'attendance.read', 'exams.read', 'homework.read',
    'homework.submit', 'fees.read', 'comms.read', 'operations.read',
  ],
};

async function main() {
  console.log('Seeding SchoolOS database (synthetic development data)...');

  // 1. Permissions & Roles
  for (const p of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { module: p.module },
      create: { code: p.code, module: p.module, description: p.code },
    });
  }
  const allPermRows = await prisma.permission.findMany();
  const permByCode = new Map(allPermRows.map((p) => [p.code, p.id]));

  const roleMap = new Map<RoleCode, string>();
  for (const roleCode of Object.keys(ROLE_PERMS) as RoleCode[]) {
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: {},
      create: { code: roleCode, name: roleCode.replace(/_/g, ' '), isSystem: true },
    });
    roleMap.set(roleCode, role.id);
    for (const pCode of ROLE_PERMS[roleCode]) {
      const pid = permByCode.get(pCode);
      if (pid) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: pid } },
          update: {},
          create: { roleId: role.id, permissionId: pid },
        });
      }
    }
  }

  // 2. Institution (Parents' Association English School & Junior College, Satara)
  const inst = await prisma.institution.upsert({
    where: { code: 'PAES-SATARA' },
    update: {},
    create: {
      code: 'PAES-SATARA',
      name: "Parents' Association English School & Junior College",
      shortName: 'PAES Satara',
      tagline: 'Holistic School & Junior College of Science Education',
      address: '166/6, Radhika Nagar, Shahunagar, Near Giriraj Nagari',
      city: 'Satara',
      state: 'Maharashtra',
      pincode: '415002',
      phone: '+91-2162-000000',
      email: 'office@schoolos.demo',
      board: 'Maharashtra State Board (SSC / HSC)',
      medium: 'English',
      primaryColor: '#1E3A5F',
      accentColor: '#0F766E',
      defaultLanguage: 'en',
    },
  });

  await prisma.campus.upsert({
    where: { institutionId_code: { institutionId: inst.id, code: 'MAIN' } },
    update: {},
    create: {
      institutionId: inst.id,
      code: 'MAIN',
      name: 'Shahunagar Main Campus',
      address: '166/6, Radhika Nagar, Shahunagar, Satara 415002',
      isMain: true,
    },
  });

  const existingAy = await prisma.academicYear.findUnique({
    where: { institutionId_name: { institutionId: inst.id, name: '2026-2027' } },
  });
  if (existingAy) {
    console.log('Seed data already present for 2026-2027. Skipping duplicates.');
    return;
  }

  const ay = await prisma.academicYear.create({
    data: {
      institutionId: inst.id,
      name: '2026-2027',
      startDate: new Date('2026-06-15'),
      endDate: new Date('2027-04-30'),
      isCurrent: true,
    },
  });

  const term1 = await prisma.academicTerm.create({
    data: { institutionId: inst.id, academicYearId: ay.id, name: 'Term 1', startDate: new Date('2026-06-15'), endDate: new Date('2026-10-31'), sortOrder: 1 },
  });
  await prisma.academicTerm.create({
    data: { institutionId: inst.id, academicYearId: ay.id, name: 'Term 2', startDate: new Date('2026-11-16'), endDate: new Date('2027-04-30'), sortOrder: 2 },
  });

  await prisma.gradingScale.create({
    data: {
      institutionId: inst.id,
      name: 'SSC / HSC Standard Scale',
      isDefault: true,
      bandsJson: [
        { min: 90, max: 100, grade: 'A+', remark: 'Outstanding' },
        { min: 80, max: 89, grade: 'A', remark: 'Excellent' },
        { min: 70, max: 79, grade: 'B+', remark: 'Very Good' },
        { min: 60, max: 69, grade: 'B', remark: 'Good' },
        { min: 50, max: 59, grade: 'C', remark: 'Satisfactory' },
        { min: 35, max: 49, grade: 'D', remark: 'Pass' },
        { min: 0, max: 34, grade: 'E', remark: 'Needs Improvement' },
      ],
    },
  });

  // 3. Streams & Classes (Nursery–KG, Std I–X, FYJC & SYJC Science)
  const scienceStream = await prisma.stream.create({
    data: { institutionId: inst.id, code: 'SCIENCE', name: 'Science', description: 'Physics, Chemistry, Mathematics, Biology, CS/IT' },
  });
  await prisma.stream.create({
    data: { institutionId: inst.id, code: 'COMMERCE', name: 'Commerce (Configurable)', description: 'Future stream slot' },
  });

  const classSpecs: { code: string; name: string; level: 'PRE_PRIMARY' | 'PRIMARY' | 'SECONDARY' | 'JUNIOR_COLLEGE'; sort: number; streamId?: string }[] = [
    { code: 'NUR', name: 'Nursery', level: 'PRE_PRIMARY', sort: 1 },
    { code: 'SRKG', name: 'Senior KG', level: 'PRE_PRIMARY', sort: 2 },
    { code: 'STD-5', name: 'Standard V', level: 'PRIMARY', sort: 7 },
    { code: 'STD-8', name: 'Standard VIII', level: 'SECONDARY', sort: 10 },
    { code: 'STD-10', name: 'Standard X (SSC)', level: 'SECONDARY', sort: 12 },
    { code: 'FYJC-SCI', name: 'Std XI — FYJC Science', level: 'JUNIOR_COLLEGE', sort: 13, streamId: scienceStream.id },
    { code: 'SYJC-SCI', name: 'Std XII — SYJC Science', level: 'JUNIOR_COLLEGE', sort: 14, streamId: scienceStream.id },
  ];

  const classesMap = new Map<string, any>();
  const divMap = new Map<string, any>();
  for (const spec of classSpecs) {
    const cls = await prisma.schoolClass.create({
      data: { institutionId: inst.id, code: spec.code, name: spec.name, level: spec.level, sortOrder: spec.sort, streamId: spec.streamId || null },
    });
    classesMap.set(spec.code, cls);
    const divA = await prisma.division.create({
      data: { institutionId: inst.id, classId: cls.id, name: 'A', capacity: 45, roomNumber: `R-${spec.sort}01` },
    });
    divMap.set(`${spec.code}-A`, divA);
    if (['STD-8', 'STD-10', 'FYJC-SCI'].includes(spec.code)) {
      const divB = await prisma.division.create({
        data: { institutionId: inst.id, classId: cls.id, name: 'B', capacity: 45, roomNumber: `R-${spec.sort}02` },
      });
      divMap.set(`${spec.code}-B`, divB);
    }
  }

  // Subjects
  const subStd8Math = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('STD-8').id, code: 'MATH-8', name: 'Mathematics', maxTheoryMarks: 100, passingMarks: 35 } });
  const subStd8Sci = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('STD-8').id, code: 'SCI-8', name: 'General Science', maxTheoryMarks: 80, maxPracticalMarks: 20, passingMarks: 35, subjectType: 'COMBINED' } });
  const subStd8Eng = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('STD-8').id, code: 'ENG-8', name: 'English', maxTheoryMarks: 100, passingMarks: 35 } });
  const subStd8Mar = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('STD-8').id, code: 'MAR-8', name: 'Marathi', maxTheoryMarks: 100, passingMarks: 35 } });

  const subFyjcPhy = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('FYJC-SCI').id, code: 'PHY-11', name: 'Physics', maxTheoryMarks: 70, maxPracticalMarks: 30, passingMarks: 35, subjectType: 'COMBINED' } });
  const subFyjcChem = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('FYJC-SCI').id, code: 'CHEM-11', name: 'Chemistry', maxTheoryMarks: 70, maxPracticalMarks: 30, passingMarks: 35, subjectType: 'COMBINED' } });
  const subFyjcMath = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('FYJC-SCI').id, code: 'MATH-11', name: 'Mathematics & Statistics', maxTheoryMarks: 80, maxPracticalMarks: 20, passingMarks: 35, subjectType: 'COMBINED' } });
  const subFyjcCs = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('FYJC-SCI').id, code: 'CS-11', name: 'Computer Science', maxTheoryMarks: 50, maxPracticalMarks: 50, passingMarks: 35, subjectType: 'COMBINED', isOptional: true } });

  const subStd5Math = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('STD-5').id, code: 'MATH-5', name: 'Mathematics', maxTheoryMarks: 100, passingMarks: 35 } });
  const subStd5Eng = await prisma.subject.create({ data: { institutionId: inst.id, classId: classesMap.get('STD-5').id, code: 'ENG-5', name: 'English', maxTheoryMarks: 100, passingMarks: 35 } });

  // 4. Demo Users for ALL 8 Roles (clearly synthetic @schoolos.demo credentials)
  const devPass = await bcrypt.hash('SchoolOS@2026', 10);
  const mkUser = async (email: string, fullName: string, role: RoleCode, phone: string, lang = 'en') =>
    prisma.user.create({
      data: {
        institutionId: inst.id,
        email,
        fullName,
        phone,
        preferredLanguage: lang,
        passwordHash: devPass,
        roles: { create: { roleId: roleMap.get(role)!, isPrimary: true } },
      },
    });

  const superAdminUser = await mkUser('superadmin@schoolos.demo', 'Aarav Kulkarni (Super Admin)', 'SUPER_ADMIN', '+91-9000000001');
  const mgmtUser = await mkUser('management@schoolos.demo', 'Sunita Deshmukh (Trustee)', 'MANAGEMENT', '+91-9000000002');
  const principalUser = await mkUser('principal@schoolos.demo', 'Dr. Rajesh Patil (Principal)', 'PRINCIPAL', '+91-9000000003');
  const adminUser = await mkUser('admin@schoolos.demo', 'Snehal Joshi (Admin Officer)', 'ADMIN', '+91-9000000004');
  const accountsUser = await mkUser('accounts@schoolos.demo', 'Prakash Shinde (Accounts Head)', 'ACCOUNTS', '+91-9000000005');

  const teacher1User = await mkUser('teacher@schoolos.demo', 'Anjali Kulkarni', 'TEACHER', '+91-9000000011');
  const teacher2User = await mkUser('teacher.physics@schoolos.demo', 'Prof. Vikram Jadhav', 'TEACHER', '+91-9000000012');
  const teacher3User = await mkUser('teacher.chem@schoolos.demo', 'Prof. Meera Naik', 'TEACHER', '+91-9000000013');

  const parent1User = await mkUser('parent@schoolos.demo', 'Suresh Deshpande', 'PARENT', '+91-9000000101');
  const parent2User = await mkUser('parent2@schoolos.demo', 'Kavita Deshpande', 'PARENT', '+91-9000000102');
  const student1User = await mkUser('student@schoolos.demo', 'Rohan Deshpande', 'STUDENT', '+91-9000000201');
  const student2User = await mkUser('student.jr@schoolos.demo', 'Ananya Deshpande', 'STUDENT', '+91-9000000202');

  // Teachers & Staff Profiles
  const t1 = await prisma.teacher.create({
    data: { institutionId: inst.id, userId: teacher1User.id, employeeCode: 'TCH-001', fullName: teacher1User.fullName, email: teacher1User.email, phone: teacher1User.phone!, qualification: 'M.Sc. Mathematics, B.Ed.', department: 'Secondary Mathematics' },
  });
  const t2 = await prisma.teacher.create({
    data: { institutionId: inst.id, userId: teacher2User.id, employeeCode: 'TCH-002', fullName: teacher2User.fullName, email: teacher2User.email, phone: teacher2User.phone!, qualification: 'M.Sc. Physics, SET', department: 'Junior College Physics' },
  });
  const t3 = await prisma.teacher.create({
    data: { institutionId: inst.id, userId: teacher3User.id, employeeCode: 'TCH-003', fullName: teacher3User.fullName, email: teacher3User.email, phone: teacher3User.phone!, qualification: 'M.Sc. Chemistry', department: 'Junior College Chemistry' },
  });
  await prisma.staff.create({
    data: { institutionId: inst.id, userId: adminUser.id, employeeCode: 'STF-001', fullName: adminUser.fullName, email: adminUser.email, phone: adminUser.phone!, designation: 'Office Superintendent', department: 'Administration' },
  });
  await prisma.staff.create({
    data: { institutionId: inst.id, userId: accountsUser.id, employeeCode: 'STF-002', fullName: accountsUser.fullName, email: accountsUser.email, phone: accountsUser.phone!, designation: 'Senior Accountant', department: 'Accounts' },
  });

  // Set Class Teachers & Assignments
  await prisma.division.update({ where: { id: divMap.get('STD-8-A').id }, data: { classTeacherId: t1.id } });
  await prisma.division.update({ where: { id: divMap.get('FYJC-SCI-A').id }, data: { classTeacherId: t2.id } });

  for (const a of [
    { teacherId: t1.id, divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Math.id, isClassTeacher: true },
    { teacherId: t1.id, divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Sci.id, isClassTeacher: false },
    { teacherId: t1.id, divisionId: divMap.get('STD-5-A').id, subjectId: subStd5Math.id, isClassTeacher: false },
    { teacherId: t2.id, divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcPhy.id, isClassTeacher: true },
    { teacherId: t2.id, divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcCs.id, isClassTeacher: false },
    { teacherId: t3.id, divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcChem.id, isClassTeacher: false },
    { teacherId: t3.id, divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Eng.id, isClassTeacher: false },
  ]) {
    await prisma.teacherAssignment.create({ data: { institutionId: inst.id, academicYearId: ay.id, ...a } });
  }

  // Parents (demonstrating 1 parent with 2 siblings + 1 student with 2 guardians!)
  const p1 = await prisma.parent.create({
    data: { institutionId: inst.id, userId: parent1User.id, fullName: parent1User.fullName, email: parent1User.email, phone: parent1User.phone!, occupation: 'Civil Engineer', address: 'Shahunagar, Satara' },
  });
  const p2 = await prisma.parent.create({
    data: { institutionId: inst.id, userId: parent2User.id, fullName: parent2User.fullName, email: parent2User.email, phone: parent2User.phone!, occupation: 'Architect', address: 'Shahunagar, Satara' },
  });

  // Students
  const s1 = await prisma.student.create({
    data: {
      institutionId: inst.id, userId: student1User.id, admissionNo: 'PAES-2026-0101', firstName: 'Rohan', lastName: 'Deshpande',
      fullName: 'Rohan Deshpande', dateOfBirth: new Date('2013-04-12'), gender: 'MALE', bloodGroup: 'O+', grNumber: 'GR-4521',
      city: 'Satara', state: 'Maharashtra', address: 'Shahunagar, Satara', emergencyPhone: '+91-9000000101',
    },
  });
  const s2 = await prisma.student.create({
    data: {
      institutionId: inst.id, userId: student2User.id, admissionNo: 'PAES-2026-0102', firstName: 'Ananya', lastName: 'Deshpande',
      fullName: 'Ananya Deshpande', dateOfBirth: new Date('2010-08-24'), gender: 'FEMALE', bloodGroup: 'A+', grNumber: 'GR-3892',
      city: 'Satara', state: 'Maharashtra', address: 'Shahunagar, Satara', emergencyPhone: '+91-9000000101',
    },
  });
  const s3 = await prisma.student.create({
    data: { institutionId: inst.id, admissionNo: 'PAES-2026-0103', firstName: 'Omkar', lastName: 'Bhosale', fullName: 'Omkar Bhosale', dateOfBirth: new Date('2013-07-03'), gender: 'MALE', bloodGroup: 'B+', grNumber: 'GR-4522', city: 'Satara', state: 'Maharashtra' },
  });
  const s4 = await prisma.student.create({
    data: { institutionId: inst.id, admissionNo: 'PAES-2026-0104', firstName: 'Tanvi', lastName: 'Pawar', fullName: 'Tanvi Pawar', dateOfBirth: new Date('2013-01-19'), gender: 'FEMALE', bloodGroup: 'AB+', grNumber: 'GR-4523', city: 'Satara', state: 'Maharashtra' },
  });
  const s5 = await prisma.student.create({
    data: { institutionId: inst.id, admissionNo: 'PAES-2026-0105', firstName: 'Siddharth', lastName: 'Chavan', fullName: 'Siddharth Chavan', dateOfBirth: new Date('2010-02-11'), gender: 'MALE', bloodGroup: 'O-', grNumber: 'GR-3893', city: 'Satara', state: 'Maharashtra' },
  });
  const s6 = await prisma.student.create({
    data: { institutionId: inst.id, admissionNo: 'PAES-2026-0106', firstName: 'Prachi', lastName: 'Kadam', fullName: 'Prachi Kadam', dateOfBirth: new Date('2016-05-22'), gender: 'FEMALE', bloodGroup: 'A+', grNumber: 'GR-5104', city: 'Satara', state: 'Maharashtra' },
  });

  // Link guardians
  await prisma.parentStudent.createMany({
    data: [
      { parentId: p1.id, studentId: s1.id, relationship: 'FATHER', isPrimary: true },
      { parentId: p2.id, studentId: s1.id, relationship: 'MOTHER', isPrimary: false },
      { parentId: p1.id, studentId: s2.id, relationship: 'FATHER', isPrimary: true },
      { parentId: p2.id, studentId: s2.id, relationship: 'MOTHER', isPrimary: false },
    ],
  });

  // DPDP Consent Records
  for (const st of [s1, s2]) {
    await prisma.consentRecord.create({
      data: {
        institutionId: inst.id,
        studentId: st.id,
        parentId: p1.id,
        purpose: 'CORE_EDUCATION_ERP',
        noticeVersion: 'v1.0-dpdp-2025',
        status: 'GRANTED',
        verificationType: 'IN_PERSON_ADMISSION_VERIFIED',
        grantedAt: new Date('2026-06-15'),
      },
    });
  }

  // Enrollments
  await prisma.classEnrollment.createMany({
    data: [
      { institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('STD-8-A').id, studentId: s1.id, rollNumber: '01' },
      { institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('STD-8-A').id, studentId: s3.id, rollNumber: '02' },
      { institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('STD-8-A').id, studentId: s4.id, rollNumber: '03' },
      { institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('FYJC-SCI-A').id, studentId: s2.id, rollNumber: '01', electivesJson: ['Computer Science'] },
      { institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('FYJC-SCI-A').id, studentId: s5.id, rollNumber: '02', electivesJson: ['Biology'] },
      { institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('STD-5-A').id, studentId: s6.id, rollNumber: '01' },
    ],
  });

  // Achievements & Emergency contacts
  await prisma.achievement.create({
    data: { studentId: s1.id, title: 'District Science Exhibition — 2nd Prize', category: 'SCIENCE_FAIR', level: 'DISTRICT', awardedDate: new Date('2026-10-12'), description: 'Solar-powered smart irrigation prototype.' },
  });
  await prisma.emergencyContact.create({
    data: { studentId: s1.id, name: 'Suresh Deshpande', relationship: 'Father', phone: '+91-9000000101', isPrimary: true },
  });

  // 5. Timetables
  const timetableRows = [
    { divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Math.id, teacherId: t1.id, dayOfWeek: 1, periodNumber: 1, startTime: '08:30', endTime: '09:15', room: 'R-1001' },
    { divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Sci.id, teacherId: t1.id, dayOfWeek: 1, periodNumber: 2, startTime: '09:15', endTime: '10:00', room: 'R-1001' },
    { divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Eng.id, teacherId: t3.id, dayOfWeek: 2, periodNumber: 1, startTime: '08:30', endTime: '09:15', room: 'R-1001' },
    { divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Mar.id, teacherId: t1.id, dayOfWeek: 3, periodNumber: 1, startTime: '08:30', endTime: '09:15', room: 'R-1001' },
    { divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcPhy.id, teacherId: t2.id, dayOfWeek: 1, periodNumber: 1, startTime: '08:15', endTime: '09:00', room: 'R-1301' },
    { divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcChem.id, teacherId: t3.id, dayOfWeek: 1, periodNumber: 2, startTime: '09:00', endTime: '09:45', room: 'R-1301' },
    { divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcCs.id, teacherId: t2.id, dayOfWeek: 3, periodNumber: 4, startTime: '11:15', endTime: '13:15', room: 'CS Lab 1', isPractical: true },
  ];
  for (const row of timetableRows) {
    await prisma.timetableSlot.create({ data: { institutionId: inst.id, ...row } });
  }

  // 6. Junior College Practical Batches, Journals & HSC Eligibility
  const phyBatch = await prisma.practicalBatch.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, divisionId: divMap.get('FYJC-SCI-A').id,
      subjectId: subFyjcPhy.id, name: 'B1 — Physics Lab', labRoom: 'Physics Lab 1', dayOfWeek: 2, timeSlot: '11:15 - 13:15',
    },
  });
  await prisma.practicalBatchStudent.createMany({
    data: [{ batchId: phyBatch.id, studentId: s2.id }, { batchId: phyBatch.id, studentId: s5.id }],
  });
  await prisma.practicalJournal.createMany({
    data: [
      { batchId: phyBatch.id, studentId: s2.id, experimentNo: 1, title: 'Vernier Calipers & Micrometer Screw Gauge', status: 'CERTIFIED', submittedAt: new Date('2026-08-10'), certifiedAt: new Date('2026-08-14'), marks: 9.5, remarks: 'Neat diagrams and accurate readings.' },
      { batchId: phyBatch.id, studentId: s2.id, experimentNo: 2, title: 'Verification of Parallelogram Law of Forces', status: 'SUBMITTED', submittedAt: new Date('2026-12-20') },
      { batchId: phyBatch.id, studentId: s2.id, experimentNo: 3, title: 'Simple Pendulum — Determination of g', status: 'PENDING' },
    ],
  });
  await prisma.hscRecord.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, studentId: s2.id, seatNumber: 'P-SAT-2027-014',
      streamName: 'Science', subjectCombination: 'English, Physics, Chemistry, Mathematics, Computer Science',
      attendancePercent: 92.5, practicalsComplete: false, internalComplete: true, isEligible: true,
      eligibilityRemarks: 'On track — complete remaining Physics Lab Journal #3.',
    },
  });

  // 7. Attendance History (last 5 school days)
  const dates = ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-26', '2026-12-29'];
  for (let i = 0; i < dates.length; i++) {
    const sess = await prisma.attendanceSession.create({
      data: { institutionId: inst.id, divisionId: divMap.get('STD-8-A').id, date: new Date(dates[i]), sessionType: 'DAILY', subjectKey: 'DAILY', markedById: t1.id },
    });
    await prisma.attendanceRecord.createMany({
      data: [
        { institutionId: inst.id, attendanceSessionId: sess.id, studentId: s1.id, status: i === 2 ? 'LATE' : 'PRESENT' },
        { institutionId: inst.id, attendanceSessionId: sess.id, studentId: s3.id, status: i === 1 ? 'ABSENT' : 'PRESENT' },
        { institutionId: inst.id, attendanceSessionId: sess.id, studentId: s4.id, status: 'PRESENT' },
      ],
    });
  }

  // 8. Homework, Assignments & Learning Resources
  await prisma.homework.createMany({
    data: [
      { institutionId: inst.id, divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Math.id, teacherId: t1.id, title: 'Linear Equations — Practice Set 4.2', description: 'Solve Q1 to Q8 neatly in the Math homework notebook showing all steps.', dueDate: new Date('2027-01-03') },
      { institutionId: inst.id, divisionId: divMap.get('STD-8-A').id, subjectId: subStd8Sci.id, teacherId: t1.id, title: 'Cell Structure Labelled Diagram', description: 'Draw and label plant cell and animal cell in your Science journal.', dueDate: new Date('2027-01-05') },
      { institutionId: inst.id, divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcPhy.id, teacherId: t2.id, title: 'Laws of Motion Numericals', description: 'Complete worksheet problems #1–#10 before next lecture.', dueDate: new Date('2027-01-04') },
    ],
  });
  await prisma.assignment.create({
    data: { institutionId: inst.id, divisionId: divMap.get('FYJC-SCI-A').id, subjectId: subFyjcCs.id, teacherId: t2.id, title: 'C++ Logic Gates Truth Table Lab Report', instructions: 'Submit summary of truth table verification and flowchart notes.', maxMarks: 20, dueDate: new Date('2027-01-10') },
  });
  await prisma.learningResource.create({
    data: { institutionId: inst.id, subjectId: subFyjcPhy.id, teacherId: t2.id, title: 'FYJC Physics Lab Manual — Part I', resourceType: 'LAB_MANUAL', description: 'Approved Maharashtra HSC experiment guidelines.', url: 'https://ebalbharati.in/' },
  });

  // 9. Examinations, Marks & Published Report Card
  const exam = await prisma.examination.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, termId: term1.id, classId: classesMap.get('STD-8').id,
      name: 'First Unit Test 2026', examType: 'UNIT_TEST', startDate: new Date('2026-09-10'), endDate: new Date('2026-09-15'),
      status: 'PUBLISHED', publishedAt: new Date('2026-09-25'),
    },
  });
  const esMath = await prisma.examinationSubject.create({
    data: { examinationId: exam.id, subjectId: subStd8Math.id, examDate: new Date('2026-09-10'), startTime: '09:00', endTime: '11:00', maxTheoryMarks: 100, passingMarks: 35, room: 'R-1001' },
  });
  const esSci = await prisma.examinationSubject.create({
    data: { examinationId: exam.id, subjectId: subStd8Sci.id, examDate: new Date('2026-09-12'), startTime: '09:00', endTime: '11:00', maxTheoryMarks: 80, maxPracticalMarks: 20, passingMarks: 35, room: 'R-1001' },
  });
  await prisma.mark.createMany({
    data: [
      { institutionId: inst.id, examinationSubjectId: esMath.id, studentId: s1.id, theoryMarks: 91, totalMarks: 91, grade: 'A+', enteredByUserId: teacher1User.id },
      { institutionId: inst.id, examinationSubjectId: esSci.id, studentId: s1.id, theoryMarks: 71, practicalMarks: 18, totalMarks: 89, grade: 'A', enteredByUserId: teacher1User.id },
      { institutionId: inst.id, examinationSubjectId: esMath.id, studentId: s3.id, theoryMarks: 78, totalMarks: 78, grade: 'B+', enteredByUserId: teacher1User.id },
      { institutionId: inst.id, examinationSubjectId: esSci.id, studentId: s3.id, theoryMarks: 62, practicalMarks: 16, totalMarks: 78, grade: 'B+', enteredByUserId: teacher1User.id },
    ],
  });
  await prisma.reportCard.create({
    data: {
      institutionId: inst.id, examinationId: exam.id, studentId: s1.id,
      totalObtained: 180, totalMax: 200, percentage: 90, overallGrade: 'A+', resultStatus: 'PASS', publishedAt: new Date('2026-09-25'),
      summaryJson: [
        { subjectName: 'Mathematics', subjectCode: 'MATH-8', theoryMarks: 91, practicalMarks: 0, totalMarks: 91, maxMarks: 100, grade: 'A+' },
        { subjectName: 'General Science', subjectCode: 'SCI-8', theoryMarks: 71, practicalMarks: 18, totalMarks: 89, maxMarks: 100, grade: 'A' },
      ],
    },
  });
  await prisma.studentRemark.create({
    data: { institutionId: inst.id, studentId: s1.id, teacherId: t1.id, category: 'APPRECIATION', remark: 'Consistently strong analytical skills in Mathematics and helpful in peer lab sessions.' },
  });

  // 10. Finance: Fee Structures, Student Ledgers & Immutable Paid Receipt
  const feeStruct8 = await prisma.feeStructure.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, classId: classesMap.get('STD-8').id,
      name: 'Standard VIII Annual Fee 2026-27',
      components: {
        create: [
          { headType: 'TUITION', name: 'Tuition Fee — Term 1', amount: 18000, instalmentNo: 1, dueDate: new Date('2026-07-15') },
          { headType: 'TUITION', name: 'Tuition Fee — Term 2', amount: 18000, instalmentNo: 2, dueDate: new Date('2027-01-15') },
          { headType: 'LAB', name: 'Science & Computer Lab Fee', amount: 3500, instalmentNo: 1, dueDate: new Date('2026-07-15') },
        ],
      },
    },
  });

  const paidLedger = await prisma.studentFeeLedger.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, studentId: s1.id, feeStructureId: feeStruct8.id,
      demandCode: 'FEE-2026-00001', title: 'Term 1 Tuition & Lab Fee — Std VIII', instalmentNo: 1,
      baseAmount: 21500, discountAmount: 0, lateFeeAmount: 0, totalAmount: 21500, paidAmount: 21500,
      dueDate: new Date('2026-07-15'), status: 'PAID',
    },
  });
  const paidPayment = await prisma.payment.create({
    data: {
      institutionId: inst.id, studentId: s1.id, ledgerId: paidLedger.id,
      idempotencyKey: 'SEED-IDEMP-00001', provider: 'TEST_RAZORPAY', providerOrderId: 'order_seed_0001',
      providerRef: 'pay_seed_0001', method: 'UPI', amount: 21500, status: 'SUCCESS', isReconciled: true,
      reconciledAt: new Date('2026-07-10'), paidByUserId: parent1User.id,
    },
  });
  await prisma.receipt.create({
    data: {
      institutionId: inst.id, paymentId: paidPayment.id, receiptNumber: 'RCP-2026-00001',
      snapshotJson: { institutionName: inst.name, studentName: s1.fullName, admissionNo: s1.admissionNo, feeTitle: paidLedger.title, amountPaid: 21500, method: 'UPI', mode: 'TEST_MODE' },
    },
  });

  await prisma.studentFeeLedger.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, studentId: s1.id, feeStructureId: feeStruct8.id,
      demandCode: 'FEE-2026-00002', title: 'Term 2 Tuition Fee — Std VIII', instalmentNo: 2,
      baseAmount: 18000, discountAmount: 0, lateFeeAmount: 0, totalAmount: 18000, paidAmount: 0,
      dueDate: new Date('2027-01-15'), status: 'PENDING',
    },
  });
  await prisma.studentFeeLedger.create({
    data: {
      institutionId: inst.id, academicYearId: ay.id, studentId: s2.id,
      demandCode: 'FEE-2026-00003', title: 'FYJC Science Term 2 Tuition & Lab Fee', instalmentNo: 2,
      baseAmount: 26500, discountAmount: 2000, lateFeeAmount: 0, totalAmount: 24500, paidAmount: 0,
      dueDate: new Date('2027-01-20'), status: 'PENDING',
    },
  });

  // 11. Announcements (Bilingual English + Marathi), Holidays, Events, Messages, PTM, Notifications
  await prisma.announcement.createMany({
    data: [
      {
        institutionId: inst.id, title: 'Winter Term Resumes & Annual Science Exhibition',
        titleMr: 'हिवाळी सत्र प्रारंभ व वार्षिक विज्ञान प्रदर्शन',
        body: 'Classes resume on 2 January 2027. Students participating in the Annual Science Exhibition must register their projects with the Physics/Chemistry department by 10 January.',
        bodyMr: '२ जानेवारी २०२७ पासून नियमित वर्ग सुरू होतील. वार्षिक विज्ञान प्रदर्शनातील विद्यार्थ्यांनी १० जानेवारीपर्यंत आपले प्रकल्प नोंदवावेत.',
        category: 'CIRCULAR', targetRoles: ['PARENT', 'STUDENT', 'TEACHER'], isPinned: true, publishedById: principalUser.id,
      },
      {
        institutionId: inst.id, title: 'Term 2 Fee Instalment Schedule',
        titleMr: 'सत्र २ शुल्क भरण्याचे वेळापत्रक',
        body: 'Parents can securely pay Term 2 fees online via UPI/Card inside the SchoolOS Parent Portal with instant receipt generation.',
        bodyMr: 'पालक शालेय पोर्टलवरून ऑनलाइन शुल्क भरून तात्काळ पावती डाउनलोड करू शकतात.',
        category: 'FEE', targetRoles: ['PARENT'], isPinned: false, publishedById: accountsUser.id,
      },
    ],
  });

  await prisma.holiday.createMany({
    data: [
      { institutionId: inst.id, academicYearId: ay.id, title: 'Makar Sankranti', titleMr: 'मकर संक्रांत', date: new Date('2027-01-14') },
      { institutionId: inst.id, academicYearId: ay.id, title: 'Republic Day', titleMr: 'प्रजासत्ताक दिन', date: new Date('2027-01-26') },
    ],
  });
  await prisma.schoolEvent.createMany({
    data: [
      { institutionId: inst.id, academicYearId: ay.id, title: 'Annual Science & Robotics Expo', titleMr: 'वार्षिक विज्ञान प्रदर्शन', eventDate: new Date('2027-01-22'), location: 'Main Auditorium, Shahunagar' },
      { institutionId: inst.id, academicYearId: ay.id, title: 'Parent-Teacher Meeting (Term 2)', titleMr: 'पालक-शिक्षक सभा', eventDate: new Date('2027-01-30'), location: 'Respective Classrooms' },
    ],
  });

  const conv = await prisma.conversation.create({
    data: {
      institutionId: inst.id, studentId: s1.id, subject: 'Math Olympiad Preparation — Rohan Deshpande', channelType: 'PARENT_TEACHER',
      participants: { create: [{ userId: parent1User.id }, { userId: teacher1User.id }] },
      messages: {
        create: [
          { senderId: parent1User.id, body: 'Good morning Ma\'am, would Rohan benefit from extra practice worksheets before the District Olympiad?' },
          { senderId: teacher1User.id, body: 'Good morning! Yes, I have shared the practice set in class and will review his solutions this Friday.' },
        ],
      },
    },
  });

  await prisma.ptmSlot.create({
    data: { institutionId: inst.id, teacherId: t1.id, date: new Date('2027-01-30'), startTime: '09:30', endTime: '09:45', location: 'Room R-1001', maxBookings: 1 },
  });

  await prisma.notification.createMany({
    data: [
      { institutionId: inst.id, userId: parent1User.id, category: 'SUCCESS', eventKey: 'RESULT_PUBLISHED', title: 'First Unit Test 2026 Result Published', body: 'Rohan Deshpande scored 180/200 (90% — Grade A+).', linkUrl: '/parent?tab=academics' },
      { institutionId: inst.id, userId: parent1User.id, category: 'ALERT', eventKey: 'FEE_DUE', title: 'Term 2 Tuition Fee Due Soon', body: 'INR 18,000 due on 2027-01-15 for Rohan Deshpande.', linkUrl: '/parent?tab=fees' },
      { institutionId: inst.id, userId: student2User.id, category: 'WARNING', eventKey: 'PRACTICAL_PENDING', title: 'Physics Lab Journal #3 Pending', body: 'Please submit Simple Pendulum readings before next Tuesday lab slot.', linkUrl: '/student?tab=junior-college' },
    ],
  });

  // 12. Operations: Admissions, Library, Transport, Inventory, Certificates
  await prisma.admission.createMany({
    data: [
      { institutionId: inst.id, applicationNo: 'ADM-2026-0001', studentName: 'Aarush Gokhale', dob: new Date('2010-03-14'), gender: 'MALE', streamName: 'Science', guardianName: 'Nitin Gokhale', guardianPhone: '+91-9000000501', previousSchool: 'Satara Public School', status: 'UNDER_REVIEW' },
      { institutionId: inst.id, applicationNo: 'ADM-2026-0002', studentName: 'Riya Kale', dob: new Date('2018-09-09'), gender: 'FEMALE', guardianName: 'Deepak Kale', guardianPhone: '+91-9000000502', status: 'APPROVED' },
    ],
  });
  await prisma.libraryBook.createMany({
    data: [
      { institutionId: inst.id, accessionNo: 'LIB-1001', title: 'Concepts of Physics — Vol 1', author: 'H. C. Verma', category: 'Junior College Physics', totalCopies: 15, availableCopies: 13, shelfLocation: 'Shelf B2' },
      { institutionId: inst.id, accessionNo: 'LIB-1002', title: 'Wings of Fire', author: 'A. P. J. Abdul Kalam', category: 'Biography', totalCopies: 8, availableCopies: 8, shelfLocation: 'Shelf A1' },
    ],
  });
  const route1 = await prisma.transportRoute.create({
    data: {
      institutionId: inst.id, routeCode: 'RT-01', name: 'Powai Naka — Shahunagar Express', vehicleNo: 'MH-11-SC-2041',
      driverName: 'Santosh Mane', driverPhone: '+91-9000000701', monthlyFee: 1400,
      stopsJson: [
        { stop: 'Powai Naka', pickupTime: '07:25' },
        { stop: 'Godoli Chowk', pickupTime: '07:40' },
        { stop: 'Radhika Nagar Gate', pickupTime: '07:55' },
      ],
    },
  });
  await prisma.transportAllocation.create({ data: { routeId: route1.id, studentId: s1.id, pickupStop: 'Godoli Chowk' } });
  await prisma.inventoryItem.createMany({
    data: [
      { institutionId: inst.id, sku: 'LAB-PHY-01', name: 'Digital Vernier Calipers', category: 'LAB_EQUIPMENT', quantity: 24, minThreshold: 10, unit: 'pcs', location: 'Physics Lab Store' },
      { institutionId: inst.id, sku: 'LAB-CHEM-02', name: 'Borosilicate Beakers 250ml', category: 'LAB_EQUIPMENT', quantity: 4, minThreshold: 12, unit: 'pcs', location: 'Chemistry Lab Store' },
    ],
  });
  await prisma.certificate.create({
    data: { institutionId: inst.id, studentId: s1.id, certificateNo: 'CERT-2026-0001', certificateType: 'BONAFIDE', purpose: 'District Scholarship Verification', status: 'ISSUED', issuedAt: new Date('2026-08-20'), issuedById: principalUser.id, snapshotJson: { studentName: s1.fullName, admissionNo: s1.admissionNo } },
  });
  await prisma.document.create({
    data: { institutionId: inst.id, studentId: s1.id, title: 'First Unit Test Marksheet PDF', category: 'MARKSHEET', fileName: 'rohan-ut1-2026.pdf', storedName: 'seed-ut1-2026.pdf', mimeType: 'application/pdf', sizeBytes: 124500, uploadedById: adminUser.id },
  });

  await prisma.auditLog.create({
    data: { institutionId: inst.id, actorId: superAdminUser.id, action: 'SYSTEM_SEED_COMPLETED', entityType: 'Institution', entityId: inst.id, metadataJson: { conversationId: conv.id, note: 'Synthetic dev seed initialized' } },
  });

  console.log('Seed completed! Default synthetic password for all demo accounts: SchoolOS@2026');
  console.log('Demo accounts: superadmin@ / management@ / principal@ / admin@ / accounts@ / teacher@ / parent@ / student@ / student.jr@ schoolos.demo');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
