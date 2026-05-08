import { eq, and, desc, asc, like, or, sql, gte, lte, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser, users,
  departments, InsertDepartment,
  positions, InsertPosition,
  employees, InsertEmployee,
  employmentHistory, InsertEmploymentHistory,
  attendance, InsertAttendance,
  leaveTypes, InsertLeaveType,
  leaveBalances, InsertLeaveBalance,
  leaveApplications, InsertLeaveApplication,
  payrollPeriods, InsertPayrollPeriod,
  payrollRecords, InsertPayrollRecord,
  payments, InsertPayment,
  receipts, InsertReceipt,
  performanceReviews, InsertPerformanceReview,
  announcements, InsertAnnouncement,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Users ────────────────────────────────────────────────────────────────────
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod", "passwordHash"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.mustChangePassword !== undefined) {
      values.mustChangePassword = user.mustChangePassword;
      updateSet.mustChangePassword = user.mustChangePassword;
    }
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) { console.error("[Database] Failed to upsert user:", error); throw error; }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const normalizedEmail = email.trim().toLowerCase();
  const result = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).orderBy(asc(users.name));
}

export async function updateUserRole(userId: number, role: InsertUser['role']) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ role }).where(eq(users.id, userId));
}

// ─── Departments ──────────────────────────────────────────────────────────────
export async function getDepartments() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(departments).where(eq(departments.isActive, true)).orderBy(asc(departments.name));
}

export async function getDepartmentById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(departments).where(eq(departments.id, id)).limit(1);
  return result[0];
}

export async function createDepartment(data: InsertDepartment) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db.insert(departments).values(data);
  return result;
}

export async function updateDepartment(id: number, data: Partial<InsertDepartment>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(departments).set(data).where(eq(departments.id, id));
}

export async function deleteDepartment(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(departments).set({ isActive: false }).where(eq(departments.id, id));
}

// ─── Positions ────────────────────────────────────────────────────────────────
export async function getPositions(departmentId?: number) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(positions.isActive, true)];
  if (departmentId) conditions.push(eq(positions.departmentId, departmentId));
  return db.select().from(positions).where(and(...conditions)).orderBy(asc(positions.title));
}

export async function getPositionById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(positions).where(eq(positions.id, id)).limit(1);
  return result[0];
}

export async function createPosition(data: InsertPosition) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(positions).values(data);
}

export async function updatePosition(id: number, data: Partial<InsertPosition>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(positions).set(data).where(eq(positions.id, id));
}

// ─── Employees ────────────────────────────────────────────────────────────────
export async function getEmployees(filters?: { departmentId?: number; status?: string; search?: string }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (filters?.departmentId) conditions.push(eq(employees.departmentId, filters.departmentId));
  if (filters?.status) conditions.push(eq(employees.employmentStatus, filters.status as any));
  if (filters?.search) {
    conditions.push(or(
      like(employees.firstName, `%${filters.search}%`),
      like(employees.lastName, `%${filters.search}%`),
      like(employees.email, `%${filters.search}%`),
      like(employees.employeeNumber, `%${filters.search}%`)
    ));
  }
  const query = db.select().from(employees);
  if (conditions.length > 0) return query.where(and(...conditions)).orderBy(asc(employees.firstName));
  return query.orderBy(asc(employees.firstName));
}

export async function getEmployeeById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
  return result[0];
}

export async function getEmployeeByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const normalizedEmail = email.trim().toLowerCase();
  const result = await db
    .select()
    .from(employees)
    .where(sql`lower(${employees.email}) = ${normalizedEmail}`)
    .limit(1);
  return result[0];
}

export async function getEmployeeByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(employees).where(eq(employees.userId, userId)).limit(1);
  return result[0];
}

export async function resolveEmployeeByUser(userId: number, email?: string | null) {
  const linkedEmployee = await getEmployeeByUserId(userId);
  if (linkedEmployee) return linkedEmployee;
  if (!email) return undefined;

  const employeeByEmail = await getEmployeeByEmail(email);
  if (!employeeByEmail) return undefined;

  // Safe auto-link: only link when the employee row is currently unassigned.
  if (employeeByEmail.userId == null) {
    await updateEmployee(employeeByEmail.id, { userId });
    return {
      ...employeeByEmail,
      userId,
    };
  }

  // If this employee is assigned to another user, do not rebind implicitly.
  return undefined;
}

export async function createEmployee(data: InsertEmployee) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(employees).values(data);
}

export async function updateEmployee(id: number, data: Partial<InsertEmployee>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(employees).set(data).where(eq(employees.id, id));
}

export async function getEmployeeCount() {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ count: sql<number>`count(*)` }).from(employees).where(eq(employees.employmentStatus, 'active'));
  return result[0]?.count ?? 0;
}

// ─── Employment History ───────────────────────────────────────────────────────
export async function getEmploymentHistory(employeeId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(employmentHistory).where(eq(employmentHistory.employeeId, employeeId)).orderBy(desc(employmentHistory.changeDate));
}

export async function createEmploymentHistory(data: InsertEmploymentHistory) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(employmentHistory).values(data);
}

// ─── Attendance ───────────────────────────────────────────────────────────────
export async function getAttendanceByEmployee(employeeId: number, startDate?: string, endDate?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(attendance.employeeId, employeeId)];
  if (startDate) conditions.push(sql`${attendance.attendanceDate} >= ${startDate}`);
  if (endDate) conditions.push(sql`${attendance.attendanceDate} <= ${endDate}`);
  return db.select().from(attendance).where(and(...conditions)).orderBy(desc(attendance.attendanceDate));
}

export async function getTodayAttendance(employeeId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const today = new Date().toISOString().split('T')[0];
  const result = await db.select().from(attendance).where(and(eq(attendance.employeeId, employeeId), sql`${attendance.attendanceDate} = ${today}`)).limit(1);
  return result[0];
}

export async function clockIn(employeeId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();
  const existing = await getTodayAttendance(employeeId);
  if (existing) {
    await db.update(attendance).set({ clockIn: now, status: 'present' }).where(eq(attendance.id, existing.id));
    return existing.id;
  }
  const result = await db.insert(attendance).values({ employeeId, attendanceDate: today as any, clockIn: now, status: 'present' });
  return (result as any).insertId;
}

export async function clockOut(employeeId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();
  const existing = await getTodayAttendance(employeeId);
  if (!existing || !existing.clockIn) throw new Error("No clock-in found for today");
  const hoursWorked = (now.getTime() - existing.clockIn.getTime()) / (1000 * 60 * 60);
  await db.update(attendance).set({ clockOut: now, hoursWorked: hoursWorked.toFixed(2) as any }).where(eq(attendance.id, existing.id));
}

export async function getAttendanceSummary(employeeId: number, month: number, year: number) {
  const db = await getDb();
  if (!db) return null;
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = `${year}-${String(month).padStart(2, '0')}-31`;
  const records = await db.select().from(attendance).where(and(eq(attendance.employeeId, employeeId), sql`${attendance.attendanceDate} >= ${startDate}`, sql`${attendance.attendanceDate} <= ${endDate}`));
  const present = records.filter(r => r.status === 'present' || r.status === 'late').length;
  const absent = records.filter(r => r.status === 'absent').length;
  const late = records.filter(r => r.status === 'late').length;
  const onLeave = records.filter(r => r.status === 'on_leave').length;
  const totalHours = records.reduce((sum, r) => sum + parseFloat(r.hoursWorked?.toString() ?? '0'), 0);
  return { present, absent, late, onLeave, totalHours: totalHours.toFixed(2), records };
}

export async function getAllAttendanceForDate(date: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(attendance).where(sql`${attendance.attendanceDate} = ${date}`);
}

// ─── Leave Types ──────────────────────────────────────────────────────────────
export async function getLeaveTypes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(leaveTypes).where(eq(leaveTypes.isActive, true));
}

export async function createLeaveType(data: InsertLeaveType) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(leaveTypes).values(data);
}

// ─── Leave Balances ───────────────────────────────────────────────────────────
export async function getLeaveBalances(employeeId: number, year: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(leaveBalances).where(and(eq(leaveBalances.employeeId, employeeId), eq(leaveBalances.year, year)));
}

export async function upsertLeaveBalance(data: InsertLeaveBalance) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(leaveBalances).values(data).onDuplicateKeyUpdate({ set: { allocated: data.allocated, used: data.used, pending: data.pending, remaining: data.remaining } });
}

// ─── Leave Applications ───────────────────────────────────────────────────────
export async function getLeaveApplications(filters?: { employeeId?: number; status?: string; managerId?: number }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (filters?.employeeId) conditions.push(eq(leaveApplications.employeeId, filters.employeeId));
  if (filters?.status) conditions.push(eq(leaveApplications.status, filters.status as any));
  const query = db.select().from(leaveApplications);
  if (conditions.length > 0) return query.where(and(...conditions)).orderBy(desc(leaveApplications.createdAt));
  return query.orderBy(desc(leaveApplications.createdAt));
}

export async function getLeaveApplicationById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(leaveApplications).where(eq(leaveApplications.id, id)).limit(1);
  return result[0];
}

export async function createLeaveApplication(data: InsertLeaveApplication) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(leaveApplications).values(data);
}

export async function updateLeaveApplication(id: number, data: Partial<InsertLeaveApplication>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(leaveApplications).set(data).where(eq(leaveApplications.id, id));
}

// ─── Payroll Periods ──────────────────────────────────────────────────────────
export async function getPayrollPeriods() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(payrollPeriods).orderBy(desc(payrollPeriods.year), desc(payrollPeriods.month));
}

export async function getPayrollPeriodById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, id)).limit(1);
  return result[0];
}

export async function createPayrollPeriod(data: InsertPayrollPeriod) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(payrollPeriods).values(data);
}

export async function updatePayrollPeriod(id: number, data: Partial<InsertPayrollPeriod>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(payrollPeriods).set(data).where(eq(payrollPeriods.id, id));
}

// ─── Payroll Records ──────────────────────────────────────────────────────────
export async function getPayrollRecords(periodId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(payrollRecords).where(eq(payrollRecords.payrollPeriodId, periodId));
}

export async function getPayrollRecordByEmployee(employeeId: number, periodId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(payrollRecords).where(and(eq(payrollRecords.employeeId, employeeId), eq(payrollRecords.payrollPeriodId, periodId))).limit(1);
  return result[0];
}

export async function getPayrollRecordById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(payrollRecords).where(eq(payrollRecords.id, id)).limit(1);
  return result[0];
}

export async function getPayrollRecordsByEmployee(employeeId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(payrollRecords).where(eq(payrollRecords.employeeId, employeeId)).orderBy(desc(payrollRecords.createdAt));
}

export async function createPayrollRecord(data: InsertPayrollRecord) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(payrollRecords).values(data);
}

export async function updatePayrollRecord(id: number, data: Partial<InsertPayrollRecord>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(payrollRecords).set(data).where(eq(payrollRecords.id, id));
}

// ─── Payments ─────────────────────────────────────────────────────────────────
export async function getPayments(filters?: { employeeId?: number; periodId?: number }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (filters?.employeeId) conditions.push(eq(payments.employeeId, filters.employeeId));
  if (filters?.periodId) conditions.push(eq(payments.payrollPeriodId, filters.periodId));
  const query = db.select().from(payments);
  if (conditions.length > 0) return query.where(and(...conditions)).orderBy(desc(payments.createdAt));
  return query.orderBy(desc(payments.createdAt));
}

export async function getPaymentById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  return result[0];
}

export async function getPaymentsByPayrollRecordId(payrollRecordId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(payments).where(eq(payments.payrollRecordId, payrollRecordId)).orderBy(desc(payments.createdAt));
}

export async function getPaymentByReferenceNumber(referenceNumber: string) {
  const db = await getDb();
  if (!db) return undefined;
  const normalizedReference = referenceNumber.trim();
  if (!normalizedReference) return undefined;
  const result = await db
    .select()
    .from(payments)
    .where(eq(payments.referenceNumber, normalizedReference))
    .limit(1);
  return result[0];
}

export async function createPayment(data: InsertPayment) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(payments).values(data);
}

export async function updatePayment(id: number, data: Partial<InsertPayment>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(payments).set(data).where(eq(payments.id, id));
}

const receiptSelectFields = {
  id: receipts.id,
  receiptNumber: receipts.receiptNumber,
  paymentId: receipts.paymentId,
  employeeId: receipts.employeeId,
  payrollPeriodId: receipts.payrollPeriodId,
  amount: receipts.amount,
  paymentMethod: receipts.paymentMethod,
  paymentDate: receipts.paymentDate,
  issuedAt: receipts.issuedAt,
  issuedBy: receipts.issuedBy,
  notes: receipts.notes,
  createdAt: receipts.createdAt,
  paymentReferenceNumber: payments.referenceNumber,
  paymentBankName: payments.bankName,
  paymentAccountNumber: payments.accountNumber,
  paymentStatus: payments.status,
  paymentDescription: payments.description,
  employeeNumber: employees.employeeNumber,
  firstName: employees.firstName,
  lastName: employees.lastName,
  middleName: employees.middleName,
  employeeEmail: employees.email,
  employeePhone: employees.phone,
  nationalId: employees.nationalId,
  kraPin: employees.kraPin,
  nhifNumber: employees.nhifNumber,
  nssfNumber: employees.nssfNumber,
  employeeBankName: employees.bankName,
  employeeBankAccountNumber: employees.bankAccountNumber,
  employeeBankBranch: employees.bankBranch,
  departmentName: departments.name,
  positionTitle: positions.title,
  payrollPeriodName: payrollPeriods.name,
  payrollMonth: payrollPeriods.month,
  payrollYear: payrollPeriods.year,
  payrollStartDate: payrollPeriods.startDate,
  payrollEndDate: payrollPeriods.endDate,
  payrollRecordId: payrollRecords.id,
  basicSalary: payrollRecords.basicSalary,
  houseAllowance: payrollRecords.houseAllowance,
  transportAllowance: payrollRecords.transportAllowance,
  medicalAllowance: payrollRecords.medicalAllowance,
  otherAllowances: payrollRecords.otherAllowances,
  grossSalary: payrollRecords.grossSalary,
  payeTax: payrollRecords.payeTax,
  nhifDeduction: payrollRecords.nhifDeduction,
  nssfDeduction: payrollRecords.nssfDeduction,
  loanDeduction: payrollRecords.loanDeduction,
  otherDeductions: payrollRecords.otherDeductions,
  totalDeductions: payrollRecords.totalDeductions,
  netSalary: payrollRecords.netSalary,
  daysWorked: payrollRecords.daysWorked,
  payrollPaymentStatus: payrollRecords.paymentStatus,
} as const;

function buildReceiptDetailsQuery(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  return db
    .select(receiptSelectFields)
    .from(receipts)
    .leftJoin(payments, eq(receipts.paymentId, payments.id))
    .leftJoin(employees, eq(receipts.employeeId, employees.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .leftJoin(positions, eq(employees.positionId, positions.id))
    .leftJoin(payrollPeriods, eq(receipts.payrollPeriodId, payrollPeriods.id))
    .leftJoin(
      payrollRecords,
      or(
        eq(payrollRecords.id, payments.payrollRecordId),
        and(
          isNull(payments.payrollRecordId),
          eq(payrollRecords.employeeId, receipts.employeeId),
          eq(payrollRecords.payrollPeriodId, receipts.payrollPeriodId),
        ),
      ),
    );
}

// ─── Receipts ─────────────────────────────────────────────────────────────────
export async function getReceipts(employeeId?: number) {
  const db = await getDb();
  if (!db) return [];
  const query = buildReceiptDetailsQuery(db);
  if (employeeId) return query.where(eq(receipts.employeeId, employeeId)).orderBy(desc(receipts.createdAt));
  return query.orderBy(desc(receipts.createdAt));
}

export async function getReceiptById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const query = buildReceiptDetailsQuery(db);
  const result = await query.where(eq(receipts.id, id)).limit(1);
  return result[0];
}

export async function createReceipt(data: InsertReceipt) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(receipts).values(data);
}

// ─── Performance Reviews ──────────────────────────────────────────────────────
export async function getPerformanceReviews(filters?: { employeeId?: number; reviewerId?: number; year?: number }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (filters?.employeeId) conditions.push(eq(performanceReviews.employeeId, filters.employeeId));
  if (filters?.reviewerId) conditions.push(eq(performanceReviews.reviewerId, filters.reviewerId));
  if (filters?.year) conditions.push(eq(performanceReviews.reviewYear, filters.year));
  const query = db.select().from(performanceReviews);
  if (conditions.length > 0) return query.where(and(...conditions)).orderBy(desc(performanceReviews.createdAt));
  return query.orderBy(desc(performanceReviews.createdAt));
}

export async function getPerformanceReviewById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(performanceReviews).where(eq(performanceReviews.id, id)).limit(1);
  return result[0];
}

export async function createPerformanceReview(data: InsertPerformanceReview) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(performanceReviews).values(data);
}

export async function updatePerformanceReview(id: number, data: Partial<InsertPerformanceReview>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(performanceReviews).set(data).where(eq(performanceReviews.id, id));
}

// ─── Announcements ────────────────────────────────────────────────────────────
export async function getAnnouncements() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(announcements).where(eq(announcements.isActive, true)).orderBy(desc(announcements.createdAt));
}

export async function createAnnouncement(data: InsertAnnouncement) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.insert(announcements).values(data);
}

// ─── Analytics ────────────────────────────────────────────────────────────────
export async function getHRAnalytics() {
  const db = await getDb();
  if (!db) return null;
  const [empCount] = await db.select({ count: sql<number>`count(*)` }).from(employees).where(eq(employees.employmentStatus, 'active'));
  const [deptCount] = await db.select({ count: sql<number>`count(*)` }).from(departments).where(eq(departments.isActive, true));
  const [pendingLeaves] = await db.select({ count: sql<number>`count(*)` }).from(leaveApplications).where(eq(leaveApplications.status, 'pending'));
  const [payrollCount] = await db.select({ count: sql<number>`count(*)` }).from(payrollPeriods).where(eq(payrollPeriods.status, 'paid'));
  const today = new Date().toISOString().split('T')[0];
  const [presentToday] = await db.select({ count: sql<number>`count(*)` }).from(attendance).where(and(sql`${attendance.attendanceDate} = ${today}`, eq(attendance.status, 'present')));
  return {
    activeEmployees: empCount?.count ?? 0,
    departments: deptCount?.count ?? 0,
    pendingLeaves: pendingLeaves?.count ?? 0,
    completedPayrolls: payrollCount?.count ?? 0,
    presentToday: presentToday?.count ?? 0,
  };
}
