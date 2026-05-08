import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { USER_ROLES } from "@shared/auth";
import { createHash, randomInt } from "crypto";
import { getSessionCookieOptions } from "./_core/cookies";
import { hashLocalPassword } from "./_core/password";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { sendBulkPayslips, isEmailConfigured, type PayslipEmailData } from "./email";

// Role guard helpers
const hrAdminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!['admin', 'hr_admin'].includes(ctx.user.role)) throw new TRPCError({ code: 'FORBIDDEN', message: 'HR Admin access required' });
  return next({ ctx });
});

const financeProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!['admin', 'hr_admin', 'finance'].includes(ctx.user.role)) throw new TRPCError({ code: 'FORBIDDEN', message: 'Finance access required' });
  return next({ ctx });
});

const managerProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!['admin', 'hr_admin', 'dept_manager'].includes(ctx.user.role)) throw new TRPCError({ code: 'FORBIDDEN', message: 'Manager access required' });
  return next({ ctx });
});

const userRoleSchema = z.enum(USER_ROLES);
const MIN_LOCAL_PASSWORD_LENGTH = 8;
const TEMP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

function createLocalOpenId(email: string) {
  const normalized = email.trim().toLowerCase();
  const digest = createHash("sha256").update(normalized).digest("hex");
  return `local_${digest.slice(0, 32)}`;
}

function generateTemporaryPassword(length = 12) {
  const targetLength = Math.max(length, MIN_LOCAL_PASSWORD_LENGTH);
  let password = "";
  for (let index = 0; index < targetLength; index++) {
    const charIndex = randomInt(0, TEMP_PASSWORD_ALPHABET.length);
    password += TEMP_PASSWORD_ALPHABET[charIndex];
  }
  return password;
}

const paymentMethodSchema = z.preprocess(
  value => {
    if (typeof value !== "string") return value;
    return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  },
  z.enum(["bank_transfer", "cash", "mobile_money", "cheque"])
);

function extractInsertId(result: unknown): number {
  if (Array.isArray(result)) {
    return extractInsertId(result[0]);
  }

  if (result && typeof result === "object" && "insertId" in result) {
    const insertId = Number((result as { insertId: unknown }).insertId);
    if (Number.isFinite(insertId) && insertId > 0) {
      return insertId;
    }
  }

  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "Failed to determine inserted row id",
  });
}

const bankDetailPaymentMethods = new Set<z.infer<typeof paymentMethodSchema>>([
  "bank_transfer",
  "cheque",
]);

function parsePaymentAmount(amount: string): number {
  const value = Number.parseFloat(amount);
  if (!Number.isFinite(value) || value <= 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Payment amount must be a positive number.",
    });
  }
  return value;
}

function parsePaymentDate(paymentDate: string): Date {
  const parsed = new Date(paymentDate);
  if (Number.isNaN(parsed.getTime())) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Payment date is invalid.",
    });
  }
  return parsed;
}

function amountsMatch(expected: number, actual: number) {
  return Math.abs(expected - actual) < 0.01;
}

function ensurePeriodPayable(period: { status: string }) {
  if (period.status === "cancelled") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cannot process payment for a cancelled payroll period.",
    });
  }

  if (period.status === "draft") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Payroll period is still draft. Process payroll before making payments.",
    });
  }
}

// ─── App Router ───────────────────────────────────────────────────────────────
export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Users / Roles ──────────────────────────────────────────────────────────
  users: router({
    list: hrAdminProcedure.query(() => db.getAllUsers()),
    updateRole: hrAdminProcedure
      .input(z.object({ userId: z.number(), role: userRoleSchema }))
      .mutation(({ input }) => db.updateUserRole(input.userId, input.role)),
    issueLocalCredentials: hrAdminProcedure
      .input(
        z
          .object({
            employeeId: z.number().optional(),
            email: z.string().email().optional(),
            name: z.string().min(1).optional(),
            role: userRoleSchema.optional(),
            temporaryPassword: z.string().min(1).optional(),
          })
          .refine(input => Boolean(input.employeeId || input.email), {
            message: "employeeId or email is required",
          })
      )
      .mutation(async ({ input }) => {
        const selectedEmployee = input.employeeId
          ? await db.getEmployeeById(input.employeeId)
          : undefined;
        if (input.employeeId && !selectedEmployee) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Selected employee was not found.",
          });
        }

        const emailFromInput = input.email?.trim().toLowerCase();
        const emailFromEmployee = selectedEmployee?.email?.trim().toLowerCase();
        const email = emailFromInput || emailFromEmployee;
        if (!email) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Employee email is required to issue login credentials.",
          });
        }

        const employeeForPassword =
          selectedEmployee ?? (await db.getEmployeeByEmail(email));
        const existingUser = await db.getUserByEmail(email);
        const openId = existingUser?.openId ?? createLocalOpenId(email);
        const employeeIdPassword = employeeForPassword?.employeeNumber?.trim();
        const temporaryPassword =
          input.temporaryPassword?.trim() ||
          employeeIdPassword ||
          generateTemporaryPassword();
        const passwordSource = input.temporaryPassword?.trim()
          ? "custom"
          : employeeIdPassword
            ? "employee_id"
            : "generated";
        const passwordHash = await hashLocalPassword(temporaryPassword);
        const employeeName = employeeForPassword
          ? [employeeForPassword.firstName, employeeForPassword.middleName, employeeForPassword.lastName]
              .filter(Boolean)
              .join(" ")
              .trim()
          : "";
        const normalizedName =
          input.name?.trim() ||
          existingUser?.name ||
          employeeName ||
          email.split("@")[0] ||
          "Employee";

        await db.upsertUser({
          openId,
          name: normalizedName,
          email,
          loginMethod: "local",
          role: input.role ?? existingUser?.role ?? "employee",
          passwordHash,
          mustChangePassword: true,
        });

        const user = await db.getUserByOpenId(openId);
        if (!user) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to issue local credentials.",
          });
        }

        if (
          employeeForPassword &&
          employeeForPassword.userId !== user.id
        ) {
          await db.updateEmployee(employeeForPassword.id, { userId: user.id });
        }

        return {
          success: true,
          temporaryPassword,
          passwordSource,
          employeeNumber: employeeForPassword?.employeeNumber ?? null,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            mustChangePassword: user.mustChangePassword,
          },
        };
      }),
  }),

  // ─── Departments ────────────────────────────────────────────────────────────
  departments: router({
    list: protectedProcedure.query(() => db.getDepartments()),
    get: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => db.getDepartmentById(input.id)),
    create: hrAdminProcedure
      .input(z.object({ name: z.string(), code: z.string(), description: z.string().optional(), parentDepartmentId: z.number().optional() }))
      .mutation(({ input }) => db.createDepartment(input)),
    update: hrAdminProcedure
      .input(z.object({ id: z.number(), name: z.string().optional(), code: z.string().optional(), description: z.string().optional(), headEmployeeId: z.number().optional() }))
      .mutation(({ input: { id, ...data } }) => db.updateDepartment(id, data)),
    delete: hrAdminProcedure.input(z.object({ id: z.number() })).mutation(({ input }) => db.deleteDepartment(input.id)),
  }),

  // ─── Positions ──────────────────────────────────────────────────────────────
  positions: router({
    list: protectedProcedure.input(z.object({ departmentId: z.number().optional() })).query(({ input }) => db.getPositions(input.departmentId)),
    get: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => db.getPositionById(input.id)),
    create: hrAdminProcedure
      .input(z.object({ title: z.string(), code: z.string(), departmentId: z.number(), gradeLevel: z.string().optional(), minSalary: z.string().optional(), maxSalary: z.string().optional(), description: z.string().optional() }))
      .mutation(({ input }) => db.createPosition(input)),
    update: hrAdminProcedure
      .input(z.object({ id: z.number(), title: z.string().optional(), gradeLevel: z.string().optional(), minSalary: z.string().optional(), maxSalary: z.string().optional(), description: z.string().optional(), isActive: z.boolean().optional() }))
      .mutation(({ input: { id, ...data } }) => db.updatePosition(id, data)),
  }),

  // ─── Employees ──────────────────────────────────────────────────────────────
  employees: router({
    list: protectedProcedure
      .input(z.object({ departmentId: z.number().optional(), status: z.string().optional(), search: z.string().optional() }))
      .query(({ input }) => db.getEmployees(input)),
    get: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => db.getEmployeeById(input.id)),
    getMyProfile: protectedProcedure.query(({ ctx }) =>
      db.resolveEmployeeByUser(ctx.user.id, ctx.user.email)
    ),
    create: hrAdminProcedure
      .input(z.object({
        employeeNumber: z.string(), firstName: z.string(), lastName: z.string(), middleName: z.string().optional(),
        email: z.string().email(), phone: z.string().optional(), nationalId: z.string().optional(),
        dateOfBirth: z.string().optional(), gender: z.enum(['male', 'female', 'other']).optional(),
        maritalStatus: z.enum(['single', 'married', 'divorced', 'widowed']).optional(),
        address: z.string().optional(), county: z.string().optional(),
        departmentId: z.number().optional(), positionId: z.number().optional(), managerId: z.number().optional(),
        employmentType: z.enum(['permanent', 'contract', 'casual', 'intern']).optional(),
        hireDate: z.string(), basicSalary: z.string(),
        bankName: z.string().optional(), bankAccountNumber: z.string().optional(), bankBranch: z.string().optional(),
        nhifNumber: z.string().optional(), nssfNumber: z.string().optional(), kraPin: z.string().optional(),
        emergencyContactName: z.string().optional(), emergencyContactPhone: z.string().optional(), emergencyContactRelation: z.string().optional(),
        userId: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const result = await db.createEmployee(input as any);
        const insertId = extractInsertId(result);
        await db.createEmploymentHistory({ employeeId: insertId, departmentId: input.departmentId, positionId: input.positionId, salary: input.basicSalary as any, changeType: 'hire', changeDate: input.hireDate as any, reason: 'Initial hire' });
        return { id: insertId };
      }),
    update: hrAdminProcedure
      .input(z.object({
        id: z.number(), firstName: z.string().optional(), lastName: z.string().optional(), middleName: z.string().optional(),
        email: z.string().email().optional(), phone: z.string().optional(), nationalId: z.string().optional(),
        address: z.string().optional(), county: z.string().optional(),
        departmentId: z.number().optional(), positionId: z.number().optional(), managerId: z.number().optional(),
        employmentType: z.enum(['permanent', 'contract', 'casual', 'intern']).optional(),
        employmentStatus: z.enum(['active', 'on_leave', 'suspended', 'terminated', 'retired']).optional(),
        basicSalary: z.string().optional(),
        bankName: z.string().optional(), bankAccountNumber: z.string().optional(), bankBranch: z.string().optional(),
        nhifNumber: z.string().optional(), nssfNumber: z.string().optional(), kraPin: z.string().optional(),
        emergencyContactName: z.string().optional(), emergencyContactPhone: z.string().optional(), emergencyContactRelation: z.string().optional(),
      }))
      .mutation(({ input: { id, ...data } }) => db.updateEmployee(id, data as any)),
    history: protectedProcedure.input(z.object({ employeeId: z.number() })).query(({ input }) => db.getEmploymentHistory(input.employeeId)),
    count: protectedProcedure.query(() => db.getEmployeeCount()),
  }),

  // ─── Attendance ─────────────────────────────────────────────────────────────
  attendance: router({
    clockIn: protectedProcedure.mutation(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) throw new TRPCError({ code: 'NOT_FOUND', message: 'Employee profile not found' });
      return db.clockIn(emp.id);
    }),
    clockOut: protectedProcedure.mutation(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) throw new TRPCError({ code: 'NOT_FOUND', message: 'Employee profile not found' });
      return db.clockOut(emp.id);
    }),
    todayStatus: protectedProcedure.query(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) return null;
      return db.getTodayAttendance(emp.id);
    }),
    myLogs: protectedProcedure
      .input(z.object({ startDate: z.string().optional(), endDate: z.string().optional() }))
      .query(async ({ ctx, input }) => {
        const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
        if (!emp) return [];
        return db.getAttendanceByEmployee(emp.id, input.startDate, input.endDate);
      }),
    employeeLogs: managerProcedure
      .input(z.object({ employeeId: z.number(), startDate: z.string().optional(), endDate: z.string().optional() }))
      .query(({ input }) => db.getAttendanceByEmployee(input.employeeId, input.startDate, input.endDate)),
    summary: protectedProcedure
      .input(z.object({ employeeId: z.number().optional(), month: z.number(), year: z.number() }))
      .query(async ({ ctx, input }) => {
        const empId = input.employeeId ?? (await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email))?.id;
        if (!empId) return null;
        return db.getAttendanceSummary(empId, input.month, input.year);
      }),
    adminClockIn: hrAdminProcedure
      .input(z.object({ employeeId: z.number() }))
      .mutation(({ input }) => db.clockIn(input.employeeId)),
  }),

  // ─── Leave ──────────────────────────────────────────────────────────────────
  leave: router({
    types: publicProcedure.query(() => db.getLeaveTypes()),
    createType: hrAdminProcedure
      .input(z.object({ name: z.string(), code: z.string(), daysAllowed: z.number(), isPaid: z.boolean().optional(), description: z.string().optional() }))
      .mutation(({ input }) => db.createLeaveType(input)),
    myApplications: protectedProcedure.query(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) return [];
      return db.getLeaveApplications({ employeeId: emp.id });
    }),
    allApplications: managerProcedure
      .input(z.object({ status: z.string().optional() }))
      .query(({ input }) => db.getLeaveApplications({ status: input.status })),
    submitApplication: protectedProcedure
      .input(z.object({ leaveTypeId: z.number(), startDate: z.string(), endDate: z.string(), daysRequested: z.string(), reason: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
        if (!emp) throw new TRPCError({ code: 'NOT_FOUND', message: 'Employee profile not found' });
        return db.createLeaveApplication({ ...input, employeeId: emp.id, startDate: new Date(input.startDate) as any, endDate: new Date(input.endDate) as any, daysRequested: input.daysRequested as any });
      }),
    review: managerProcedure
      .input(z.object({ id: z.number(), status: z.enum(['approved', 'rejected']), reviewNotes: z.string().optional() }))
      .mutation(({ ctx, input }) => db.updateLeaveApplication(input.id, { status: input.status, reviewedBy: ctx.user.id, reviewedAt: new Date(), reviewNotes: input.reviewNotes })),
    cancel: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => db.updateLeaveApplication(input.id, { status: 'cancelled' })),
    balances: protectedProcedure
      .input(z.object({ year: z.number().optional() }))
      .query(async ({ ctx, input }) => {
        const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
        if (!emp) return [];
        return db.getLeaveBalances(emp.id, input.year ?? new Date().getFullYear());
      }),
    employeeBalances: hrAdminProcedure
      .input(z.object({ employeeId: z.number(), year: z.number().optional() }))
      .query(({ input }) => db.getLeaveBalances(input.employeeId, input.year ?? new Date().getFullYear())),
    setBalance: hrAdminProcedure
      .input(z.object({ employeeId: z.number(), leaveTypeId: z.number(), year: z.number(), allocated: z.string(), used: z.string().optional(), pending: z.string().optional(), remaining: z.string().optional() }))
      .mutation(({ input }) => db.upsertLeaveBalance({ ...input, allocated: input.allocated as any, used: (input.used ?? '0') as any, pending: (input.pending ?? '0') as any, remaining: (input.remaining ?? input.allocated) as any })),
  }),

  // ─── Payroll ─────────────────────────────────────────────────────────────────
  payroll: router({
    periods: protectedProcedure.query(() => db.getPayrollPeriods()),
    getPeriod: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => db.getPayrollPeriodById(input.id)),
    createPeriod: financeProcedure
      .input(z.object({ name: z.string(), month: z.number(), year: z.number(), startDate: z.string(), endDate: z.string(), paymentDate: z.string().optional() }))
      .mutation(({ input }) => db.createPayrollPeriod(input as any)),
    updatePeriod: financeProcedure
      .input(z.object({ id: z.number(), status: z.enum(['draft', 'processing', 'approved', 'paid', 'cancelled']).optional(), paymentDate: z.string().optional(), totalGross: z.string().optional(), totalDeductions: z.string().optional(), totalNet: z.string().optional() }))
      .mutation(({ input: { id, ...data } }) => db.updatePayrollPeriod(id, data as any)),
    records: financeProcedure.input(z.object({ periodId: z.number() })).query(({ input }) => db.getPayrollRecords(input.periodId)),
    myPayslips: protectedProcedure.query(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) return [];
      return db.getPayrollRecordsByEmployee(emp.id);
    }),
    processPayroll: financeProcedure
      .input(z.object({ periodId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const period = await db.getPayrollPeriodById(input.periodId);
        if (!period) throw new TRPCError({ code: 'NOT_FOUND' });
        const allEmployees = await db.getEmployees({ status: 'active' });
        let totalGross = 0, totalDeductions = 0, totalNet = 0;
        for (const emp of allEmployees) {
          const basic = parseFloat(emp.basicSalary?.toString() ?? '0');
          const house = basic * 0.15;
          const transport = basic * 0.05;
          const medical = basic * 0.03;
          const gross = basic + house + transport + medical;
          // Kenya PAYE calculation (simplified)
          let paye = 0;
          if (gross > 24000) paye = (gross - 24000) * 0.25 + (24000 - 12000) * 0.15 + 12000 * 0.10;
          else if (gross > 12000) paye = (gross - 12000) * 0.15 + 12000 * 0.10;
          else paye = gross * 0.10;
          paye = Math.max(0, paye - 2400); // Personal relief
          const nhif = gross > 100000 ? 1700 : gross > 50000 ? 1500 : gross > 30000 ? 1200 : 900;
          const nssf = Math.min(gross * 0.06, 2160);
          const totalDed = paye + nhif + nssf;
          const net = gross - totalDed;
          totalGross += gross; totalDeductions += totalDed; totalNet += net;
          const existing = await db.getPayrollRecordByEmployee(emp.id, input.periodId);
          if (!existing) {
            await db.createPayrollRecord({ payrollPeriodId: input.periodId, employeeId: emp.id, basicSalary: basic.toFixed(2) as any, houseAllowance: house.toFixed(2) as any, transportAllowance: transport.toFixed(2) as any, medicalAllowance: medical.toFixed(2) as any, grossSalary: gross.toFixed(2) as any, payeTax: paye.toFixed(2) as any, nhifDeduction: nhif.toFixed(2) as any, nssfDeduction: nssf.toFixed(2) as any, totalDeductions: totalDed.toFixed(2) as any, netSalary: net.toFixed(2) as any });
          }
        }
        await db.updatePayrollPeriod(input.periodId, { status: 'processing', processedBy: ctx.user.id, totalGross: totalGross.toFixed(2) as any, totalDeductions: totalDeductions.toFixed(2) as any, totalNet: totalNet.toFixed(2) as any });
        return { processed: allEmployees.length, totalGross, totalNet };
      }),
    sendPayslips: financeProcedure
      .input(z.object({ periodId: z.number() }))
      .mutation(async ({ input }) => {
        const period = await db.getPayrollPeriodById(input.periodId);
        if (!period) throw new TRPCError({ code: 'NOT_FOUND', message: 'Payroll period not found' });
        const records = await db.getPayrollRecords(input.periodId);
        if (records.length === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'No payroll records found. Run payroll processing first.' });
        const payslips: Array<{ employeeId: number } & PayslipEmailData> = [];
        for (const rec of records) {
          const emp = await db.getEmployeeById(rec.employeeId);
          if (!emp) continue;
          const dept = emp.departmentId ? await db.getDepartmentById(emp.departmentId) : null;
          const pos = emp.positionId ? await db.getPositionById(emp.positionId) : null;
          // Find receipt for this record if paid
          const payments = await db.getPayments({ employeeId: emp.id, periodId: input.periodId });
          const receipt = payments.length > 0 ? await db.getReceiptById(payments[0].id).catch(() => null) : null;
          payslips.push({
            employeeId: emp.id,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            employeeNumber: emp.employeeNumber,
            employeeEmail: emp.email ?? '',
            department: dept?.name ?? 'N/A',
            position: pos?.title ?? 'N/A',
            payPeriod: period.name,
            paymentDate: payments[0]?.paymentDate ? new Date(payments[0].paymentDate).toLocaleDateString('en-KE') : new Date().toLocaleDateString('en-KE'),
            basicSalary: parseFloat(rec.basicSalary?.toString() ?? '0'),
            houseAllowance: parseFloat(rec.houseAllowance?.toString() ?? '0'),
            transportAllowance: parseFloat(rec.transportAllowance?.toString() ?? '0'),
            medicalAllowance: parseFloat(rec.medicalAllowance?.toString() ?? '0'),
            otherAllowances: 0,
            grossSalary: parseFloat(rec.grossSalary?.toString() ?? '0'),
            payeTax: parseFloat(rec.payeTax?.toString() ?? '0'),
            nhifDeduction: parseFloat(rec.nhifDeduction?.toString() ?? '0'),
            nssfDeduction: parseFloat(rec.nssfDeduction?.toString() ?? '0'),
            otherDeductions: 0,
            totalDeductions: parseFloat(rec.totalDeductions?.toString() ?? '0'),
            netSalary: parseFloat(rec.netSalary?.toString() ?? '0'),
            paymentMethod: payments[0]?.paymentMethod ?? 'bank_transfer',
            receiptNumber: (receipt as any)?.receiptNumber ?? undefined,
          });
        }
        const result = await sendBulkPayslips(payslips);
        return { ...result, emailConfigured: isEmailConfigured() };
      }),
    emailStatus: financeProcedure.query(() => ({ configured: isEmailConfigured() })),
    approvePeriod: hrAdminProcedure
      .input(z.object({ periodId: z.number() }))
      .mutation(({ ctx, input }) => db.updatePayrollPeriod(input.periodId, { status: 'approved', approvedBy: ctx.user.id })),
  }),

  // ─── Payments ────────────────────────────────────────────────────────────────
  payments: router({
    list: financeProcedure.input(z.object({ employeeId: z.number().optional(), periodId: z.number().optional() })).query(({ input }) => db.getPayments(input)),
    myPayments: protectedProcedure.query(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) return [];
      return db.getPayments({ employeeId: emp.id });
    }),
    create: financeProcedure
      .input(z.object({
        employeeId: z.number(), payrollPeriodId: z.number().optional(), payrollRecordId: z.number().optional(),
        amount: z.string(), paymentMethod: paymentMethodSchema,
        paymentDate: z.string(), referenceNumber: z.string().optional(),
        bankName: z.string().optional(), accountNumber: z.string().optional(),
        description: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const amountValue = parsePaymentAmount(input.amount);
        const paymentDate = parsePaymentDate(input.paymentDate);

        const employee = await db.getEmployeeById(input.employeeId);
        if (!employee) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found." });
        }
        if (employee.employmentStatus !== "active") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Only active employees can be paid.",
          });
        }

        const referenceNumber = input.referenceNumber?.trim() || undefined;
        if (referenceNumber) {
          const existingReference = await db.getPaymentByReferenceNumber(referenceNumber);
          if (existingReference) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "Reference number already exists. Use a unique payment reference.",
            });
          }
        }

        const bankName = input.bankName?.trim() || employee.bankName || undefined;
        const accountNumber = input.accountNumber?.trim() || employee.bankAccountNumber || undefined;
        if (bankDetailPaymentMethods.has(input.paymentMethod) && (!bankName || !accountNumber)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Bank name and account number are required for this payment method.",
          });
        }

        let payrollPeriodId = input.payrollPeriodId;
        let payrollRecordId = input.payrollRecordId;
        let linkedPayrollRecord = input.payrollRecordId
          ? await db.getPayrollRecordById(input.payrollRecordId)
          : undefined;

        if (payrollRecordId && !linkedPayrollRecord) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Selected payroll record was not found.",
          });
        }

        if (linkedPayrollRecord && linkedPayrollRecord.employeeId !== input.employeeId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Payroll record does not belong to the selected employee.",
          });
        }

        if (linkedPayrollRecord && payrollPeriodId && linkedPayrollRecord.payrollPeriodId !== payrollPeriodId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Payroll record does not match the selected payroll period.",
          });
        }

        if (linkedPayrollRecord) {
          payrollPeriodId = linkedPayrollRecord.payrollPeriodId;
          payrollRecordId = linkedPayrollRecord.id;
        }

        if (payrollPeriodId) {
          const payrollPeriod = await db.getPayrollPeriodById(payrollPeriodId);
          if (!payrollPeriod) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Payroll period not found.",
            });
          }
          ensurePeriodPayable(payrollPeriod);

          if (!linkedPayrollRecord) {
            linkedPayrollRecord = await db.getPayrollRecordByEmployee(input.employeeId, payrollPeriodId);
            if (!linkedPayrollRecord) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: "No payroll record found for this employee in the selected period.",
              });
            }
            payrollRecordId = linkedPayrollRecord.id;
          }
        }

        if (linkedPayrollRecord) {
          if (linkedPayrollRecord.paymentStatus !== "pending") {
            throw new TRPCError({
              code: "CONFLICT",
              message: "This payroll record is already paid or not payable.",
            });
          }

          const expectedNet = Number.parseFloat(linkedPayrollRecord.netSalary?.toString() ?? "0");
          if (!amountsMatch(expectedNet, amountValue)) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Amount integrity check failed. Expected net salary KES ${expectedNet.toFixed(2)}.`,
            });
          }

          const recordPayments = await db.getPaymentsByPayrollRecordId(linkedPayrollRecord.id);
          if (recordPayments.some(payment => payment.status === "completed")) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "A completed payment already exists for this payroll record.",
            });
          }
        }

        const result = await db.createPayment({
          ...input,
          payrollPeriodId,
          payrollRecordId,
          amount: amountValue.toFixed(2) as any,
          paymentDate,
          referenceNumber,
          bankName,
          accountNumber,
          processedBy: ctx.user.id,
          status: 'completed',
        });
        const paymentId = extractInsertId(result);
        // Auto-generate receipt
        const receiptNumber = `RCP-${Date.now()}-${paymentId}`;
        await db.createReceipt({
          receiptNumber,
          paymentId,
          employeeId: input.employeeId,
          payrollPeriodId,
          amount: amountValue.toFixed(2) as any,
          paymentMethod: input.paymentMethod,
          paymentDate,
          issuedBy: ctx.user.id,
        });
        await db.updatePayment(paymentId, { receiptGenerated: true });
        // Update payroll record if linked
        if (payrollRecordId) await db.updatePayrollRecord(payrollRecordId, { paymentStatus: 'paid' });

        if (payrollPeriodId) {
          const allPeriodRecords = await db.getPayrollRecords(payrollPeriodId);
          if (allPeriodRecords.length > 0 && allPeriodRecords.every(record => record.paymentStatus === "paid")) {
            await db.updatePayrollPeriod(payrollPeriodId, { status: "paid" });
          }
        }

        return { paymentId, receiptNumber };
      }),
    processAllForPeriod: financeProcedure
      .input(z.object({ periodId: z.number(), departmentId: z.number().optional(), paymentMethod: paymentMethodSchema, paymentDate: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const paymentDate = parsePaymentDate(input.paymentDate);
        const payrollPeriod = await db.getPayrollPeriodById(input.periodId);
        if (!payrollPeriod) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Payroll period not found.",
          });
        }
        ensurePeriodPayable(payrollPeriod);

        if (input.departmentId) {
          const department = await db.getDepartmentById(input.departmentId);
          if (!department || !department.isActive) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Selected department is invalid or inactive.",
            });
          }
        }

        const records = await db.getPayrollRecords(input.periodId);
        let scopedRecords = records;
        let scopedEmployees = await db.getEmployees({ status: "active" });

        if (input.departmentId) {
          scopedEmployees = await db.getEmployees({
            departmentId: input.departmentId,
            status: "active",
          });
          const departmentEmployeeIds = new Set(scopedEmployees.map(emp => emp.id));
          scopedRecords = records.filter(record => departmentEmployeeIds.has(record.employeeId));
        }

        const employeeById = new Map(scopedEmployees.map(employee => [employee.id, employee]));
        const periodPayments = await db.getPayments({ periodId: input.periodId });
        const paidRecordIds = new Set(
          periodPayments
            .filter(payment => payment.status === "completed" && payment.payrollRecordId != null)
            .map(payment => payment.payrollRecordId as number),
        );

        const pending = scopedRecords.filter(r => r.paymentStatus === 'pending');
        const payableRecords = pending.filter(record => !paidRecordIds.has(record.id));
        const duplicatedRecords = pending.filter(record => paidRecordIds.has(record.id));
        for (const duplicated of duplicatedRecords) {
          await db.updatePayrollRecord(duplicated.id, { paymentStatus: "paid" });
        }

        const recordsMissingBankDetails = payableRecords
          .filter(record => {
            if (!bankDetailPaymentMethods.has(input.paymentMethod)) return false;
            const employee = employeeById.get(record.employeeId);
            return !employee?.bankName || !employee?.bankAccountNumber;
          })
          .map(record => employeeById.get(record.employeeId)?.employeeNumber ?? `#${record.employeeId}`);

        if (recordsMissingBankDetails.length > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Bank details missing for employees: ${recordsMissingBankDetails.join(", ")}`,
          });
        }

        const invalidNetSalaryRecords = payableRecords.filter(
          record => Number.parseFloat(record.netSalary?.toString() ?? "0") <= 0,
        );
        if (invalidNetSalaryRecords.length > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "One or more payroll records have invalid net salary values.",
          });
        }

        if (pending.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: input.departmentId
              ? "No pending payroll records found for the selected department in this period."
              : "No pending payroll records found for this period.",
          });
        }
        if (payableRecords.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Pending records already have completed payments. Integrity sync has been applied.",
          });
        }

        let processed = 0;
        for (const rec of payableRecords) {
          const employee = employeeById.get(rec.employeeId);
          const result = await db.createPayment({
            employeeId: rec.employeeId,
            payrollPeriodId: input.periodId,
            payrollRecordId: rec.id,
            amount: rec.netSalary,
            paymentMethod: input.paymentMethod,
            paymentDate,
            bankName: employee?.bankName ?? undefined,
            accountNumber: employee?.bankAccountNumber ?? undefined,
            processedBy: ctx.user.id,
            status: 'completed',
          });
          const paymentId = extractInsertId(result);
          const receiptNumber = `RCP-${Date.now()}-${paymentId}-${rec.employeeId}`;
          await db.createReceipt({
            receiptNumber,
            paymentId,
            employeeId: rec.employeeId,
            payrollPeriodId: input.periodId,
            amount: rec.netSalary,
            paymentMethod: input.paymentMethod,
            paymentDate,
            issuedBy: ctx.user.id,
          });
          await db.updatePayment(paymentId, { receiptGenerated: true });
          await db.updatePayrollRecord(rec.id, { paymentStatus: 'paid' });
          processed++;
        }

        const refreshedPeriodRecords = await db.getPayrollRecords(input.periodId);
        if (refreshedPeriodRecords.length > 0 && refreshedPeriodRecords.every(record => record.paymentStatus === "paid")) {
          await db.updatePayrollPeriod(input.periodId, { status: 'paid' });
        }

        return { processed, departmentId: input.departmentId ?? null };
      }),
  }),

  // ─── Receipts ────────────────────────────────────────────────────────────────
  receipts: router({
    list: financeProcedure.input(z.object({ employeeId: z.number().optional() })).query(({ input }) => db.getReceipts(input.employeeId)),
    myReceipts: protectedProcedure.query(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) return [];
      return db.getReceipts(emp.id);
    }),
    get: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => db.getReceiptById(input.id)),
  }),

  // ─── Performance ─────────────────────────────────────────────────────────────
  performance: router({
    list: managerProcedure
      .input(z.object({ employeeId: z.number().optional(), year: z.number().optional() }))
      .query(({ ctx, input }) => db.getPerformanceReviews({ ...input, reviewerId: ['admin', 'hr_admin'].includes(ctx.user.role) ? undefined : ctx.user.id })),
    myReviews: protectedProcedure.query(async ({ ctx }) => {
      const emp = await db.resolveEmployeeByUser(ctx.user.id, ctx.user.email);
      if (!emp) return [];
      return db.getPerformanceReviews({ employeeId: emp.id });
    }),
    get: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => db.getPerformanceReviewById(input.id)),
    create: managerProcedure
      .input(z.object({
        employeeId: z.number(), reviewPeriod: z.string(), reviewYear: z.number(),
        reviewType: z.enum(['annual', 'mid_year', 'probation', 'quarterly']).optional(),
        workQualityRating: z.string().optional(), productivityRating: z.string().optional(),
        teamworkRating: z.string().optional(), communicationRating: z.string().optional(),
        initiativeRating: z.string().optional(), attendanceRating: z.string().optional(),
        strengths: z.string().optional(), areasForImprovement: z.string().optional(),
        goals: z.string().optional(), reviewerComments: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const ratings = [input.workQualityRating, input.productivityRating, input.teamworkRating, input.communicationRating, input.initiativeRating, input.attendanceRating].filter(Boolean).map(Number);
        const overall = ratings.length > 0 ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : null;
        return db.createPerformanceReview({ ...input, reviewerId: ctx.user.id, overallRating: overall as any, workQualityRating: input.workQualityRating as any, productivityRating: input.productivityRating as any, teamworkRating: input.teamworkRating as any, communicationRating: input.communicationRating as any, initiativeRating: input.initiativeRating as any, attendanceRating: input.attendanceRating as any, status: 'submitted', submittedAt: new Date() });
      }),
    acknowledge: protectedProcedure
      .input(z.object({ id: z.number(), employeeComments: z.string().optional() }))
      .mutation(({ input }) => db.updatePerformanceReview(input.id, { status: 'acknowledged', acknowledgedAt: new Date(), employeeComments: input.employeeComments })),
  }),

  // ─── Announcements ───────────────────────────────────────────────────────────
  announcements: router({
    list: protectedProcedure.query(() => db.getAnnouncements()),
    create: hrAdminProcedure
      .input(z.object({ title: z.string(), content: z.string(), targetRole: z.string().optional() }))
      .mutation(({ ctx, input }) => db.createAnnouncement({ ...input, createdBy: ctx.user.id })),
  }),

  // ─── Analytics ───────────────────────────────────────────────────────────────
  analytics: router({
    hrSummary: protectedProcedure.query(() => db.getHRAnalytics()),
  }),
});

export type AppRouter = typeof appRouter;
