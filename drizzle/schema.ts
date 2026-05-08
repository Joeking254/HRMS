import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  date,
  boolean,
  json,
} from "drizzle-orm/mysql-core";

// ─── Core Users ───────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  mustChangePassword: boolean("mustChangePassword").default(false).notNull(),
  role: mysqlEnum("role", ["user", "admin", "hr_admin", "dept_manager", "employee", "finance"]).default("employee").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Departments ──────────────────────────────────────────────────────────────
export const departments = mysqlTable("departments", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  description: text("description"),
  headEmployeeId: int("headEmployeeId"),
  parentDepartmentId: int("parentDepartmentId"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Department = typeof departments.$inferSelect;
export type InsertDepartment = typeof departments.$inferInsert;

// ─── Positions ────────────────────────────────────────────────────────────────
export const positions = mysqlTable("positions", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  departmentId: int("departmentId").notNull(),
  gradeLevel: varchar("gradeLevel", { length: 50 }),
  minSalary: decimal("minSalary", { precision: 15, scale: 2 }),
  maxSalary: decimal("maxSalary", { precision: 15, scale: 2 }),
  description: text("description"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Position = typeof positions.$inferSelect;
export type InsertPosition = typeof positions.$inferInsert;

// ─── Employees ────────────────────────────────────────────────────────────────
export const employees = mysqlTable("employees", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId"),
  employeeNumber: varchar("employeeNumber", { length: 50 }).notNull().unique(),
  firstName: varchar("firstName", { length: 100 }).notNull(),
  lastName: varchar("lastName", { length: 100 }).notNull(),
  middleName: varchar("middleName", { length: 100 }),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  nationalId: varchar("nationalId", { length: 50 }),
  dateOfBirth: date("dateOfBirth"),
  gender: mysqlEnum("gender", ["male", "female", "other"]),
  maritalStatus: mysqlEnum("maritalStatus", ["single", "married", "divorced", "widowed"]),
  nationality: varchar("nationality", { length: 100 }).default("Kenyan"),
  address: text("address"),
  county: varchar("county", { length: 100 }),
  departmentId: int("departmentId"),
  positionId: int("positionId"),
  managerId: int("managerId"),
  employmentType: mysqlEnum("employmentType", ["permanent", "contract", "casual", "intern"]).default("permanent").notNull(),
  employmentStatus: mysqlEnum("employmentStatus", ["active", "on_leave", "suspended", "terminated", "retired"]).default("active").notNull(),
  hireDate: date("hireDate").notNull(),
  terminationDate: date("terminationDate"),
  basicSalary: decimal("basicSalary", { precision: 15, scale: 2 }).default("0.00").notNull(),
  bankName: varchar("bankName", { length: 255 }),
  bankAccountNumber: varchar("bankAccountNumber", { length: 100 }),
  bankBranch: varchar("bankBranch", { length: 255 }),
  nhifNumber: varchar("nhifNumber", { length: 50 }),
  nssfNumber: varchar("nssfNumber", { length: 50 }),
  kraPin: varchar("kraPin", { length: 50 }),
  emergencyContactName: varchar("emergencyContactName", { length: 255 }),
  emergencyContactPhone: varchar("emergencyContactPhone", { length: 20 }),
  emergencyContactRelation: varchar("emergencyContactRelation", { length: 100 }),
  profilePhoto: text("profilePhoto"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = typeof employees.$inferInsert;

// ─── Employment History ───────────────────────────────────────────────────────
export const employmentHistory = mysqlTable("employment_history", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  departmentId: int("departmentId"),
  positionId: int("positionId"),
  salary: decimal("salary", { precision: 15, scale: 2 }),
  changeType: mysqlEnum("changeType", ["hire", "promotion", "transfer", "demotion", "salary_change", "termination"]).notNull(),
  changeDate: date("changeDate").notNull(),
  reason: text("reason"),
  approvedBy: int("approvedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EmploymentHistory = typeof employmentHistory.$inferSelect;
export type InsertEmploymentHistory = typeof employmentHistory.$inferInsert;

// ─── Attendance ───────────────────────────────────────────────────────────────
export const attendance = mysqlTable("attendance", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  attendanceDate: date("attendanceDate").notNull(),
  clockIn: timestamp("clockIn"),
  clockOut: timestamp("clockOut"),
  hoursWorked: decimal("hoursWorked", { precision: 5, scale: 2 }),
  status: mysqlEnum("status", ["present", "absent", "late", "half_day", "on_leave", "holiday", "weekend"]).default("present").notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Attendance = typeof attendance.$inferSelect;
export type InsertAttendance = typeof attendance.$inferInsert;

// ─── Leave Types ──────────────────────────────────────────────────────────────
export const leaveTypes = mysqlTable("leave_types", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  daysAllowed: int("daysAllowed").notNull(),
  isPaid: boolean("isPaid").default(true).notNull(),
  description: text("description"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type LeaveType = typeof leaveTypes.$inferSelect;
export type InsertLeaveType = typeof leaveTypes.$inferInsert;

// ─── Leave Balances ───────────────────────────────────────────────────────────
export const leaveBalances = mysqlTable("leave_balances", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  leaveTypeId: int("leaveTypeId").notNull(),
  year: int("year").notNull(),
  allocated: decimal("allocated", { precision: 5, scale: 1 }).default("0.0").notNull(),
  used: decimal("used", { precision: 5, scale: 1 }).default("0.0").notNull(),
  pending: decimal("pending", { precision: 5, scale: 1 }).default("0.0").notNull(),
  remaining: decimal("remaining", { precision: 5, scale: 1 }).default("0.0").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LeaveBalance = typeof leaveBalances.$inferSelect;
export type InsertLeaveBalance = typeof leaveBalances.$inferInsert;

// ─── Leave Applications ───────────────────────────────────────────────────────
export const leaveApplications = mysqlTable("leave_applications", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  leaveTypeId: int("leaveTypeId").notNull(),
  startDate: date("startDate").notNull(),
  endDate: date("endDate").notNull(),
  daysRequested: decimal("daysRequested", { precision: 5, scale: 1 }).notNull(),
  reason: text("reason"),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "cancelled"]).default("pending").notNull(),
  reviewedBy: int("reviewedBy"),
  reviewedAt: timestamp("reviewedAt"),
  reviewNotes: text("reviewNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LeaveApplication = typeof leaveApplications.$inferSelect;
export type InsertLeaveApplication = typeof leaveApplications.$inferInsert;

// ─── Payroll Periods ──────────────────────────────────────────────────────────
export const payrollPeriods = mysqlTable("payroll_periods", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  month: int("month").notNull(),
  year: int("year").notNull(),
  startDate: date("startDate").notNull(),
  endDate: date("endDate").notNull(),
  paymentDate: date("paymentDate"),
  status: mysqlEnum("status", ["draft", "processing", "approved", "paid", "cancelled"]).default("draft").notNull(),
  processedBy: int("processedBy"),
  approvedBy: int("approvedBy"),
  totalGross: decimal("totalGross", { precision: 15, scale: 2 }).default("0.00"),
  totalDeductions: decimal("totalDeductions", { precision: 15, scale: 2 }).default("0.00"),
  totalNet: decimal("totalNet", { precision: 15, scale: 2 }).default("0.00"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PayrollPeriod = typeof payrollPeriods.$inferSelect;
export type InsertPayrollPeriod = typeof payrollPeriods.$inferInsert;

// ─── Payroll Records ──────────────────────────────────────────────────────────
export const payrollRecords = mysqlTable("payroll_records", {
  id: int("id").autoincrement().primaryKey(),
  payrollPeriodId: int("payrollPeriodId").notNull(),
  employeeId: int("employeeId").notNull(),
  basicSalary: decimal("basicSalary", { precision: 15, scale: 2 }).notNull(),
  houseAllowance: decimal("houseAllowance", { precision: 15, scale: 2 }).default("0.00"),
  transportAllowance: decimal("transportAllowance", { precision: 15, scale: 2 }).default("0.00"),
  medicalAllowance: decimal("medicalAllowance", { precision: 15, scale: 2 }).default("0.00"),
  otherAllowances: decimal("otherAllowances", { precision: 15, scale: 2 }).default("0.00"),
  grossSalary: decimal("grossSalary", { precision: 15, scale: 2 }).notNull(),
  payeTax: decimal("payeTax", { precision: 15, scale: 2 }).default("0.00"),
  nhifDeduction: decimal("nhifDeduction", { precision: 15, scale: 2 }).default("0.00"),
  nssfDeduction: decimal("nssfDeduction", { precision: 15, scale: 2 }).default("0.00"),
  loanDeduction: decimal("loanDeduction", { precision: 15, scale: 2 }).default("0.00"),
  otherDeductions: decimal("otherDeductions", { precision: 15, scale: 2 }).default("0.00"),
  totalDeductions: decimal("totalDeductions", { precision: 15, scale: 2 }).notNull(),
  netSalary: decimal("netSalary", { precision: 15, scale: 2 }).notNull(),
  daysWorked: int("daysWorked"),
  paymentStatus: mysqlEnum("paymentStatus", ["pending", "paid", "failed"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PayrollRecord = typeof payrollRecords.$inferSelect;
export type InsertPayrollRecord = typeof payrollRecords.$inferInsert;

// ─── Payments ─────────────────────────────────────────────────────────────────
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  payrollRecordId: int("payrollRecordId").unique(),
  employeeId: int("employeeId").notNull(),
  payrollPeriodId: int("payrollPeriodId"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["bank_transfer", "cash", "mobile_money", "cheque"]).notNull(),
  paymentDate: date("paymentDate").notNull(),
  referenceNumber: varchar("referenceNumber", { length: 100 }).unique(),
  bankName: varchar("bankName", { length: 255 }),
  accountNumber: varchar("accountNumber", { length: 100 }),
  status: mysqlEnum("status", ["pending", "completed", "failed", "reversed"]).default("pending").notNull(),
  description: text("description"),
  processedBy: int("processedBy"),
  receiptGenerated: boolean("receiptGenerated").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

// ─── Receipts ─────────────────────────────────────────────────────────────────
export const receipts = mysqlTable("receipts", {
  id: int("id").autoincrement().primaryKey(),
  receiptNumber: varchar("receiptNumber", { length: 100 }).notNull().unique(),
  paymentId: int("paymentId").notNull().unique(),
  employeeId: int("employeeId").notNull(),
  payrollPeriodId: int("payrollPeriodId"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  paymentMethod: varchar("paymentMethod", { length: 50 }).notNull(),
  paymentDate: date("paymentDate").notNull(),
  issuedAt: timestamp("issuedAt").defaultNow().notNull(),
  issuedBy: int("issuedBy"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Receipt = typeof receipts.$inferSelect;
export type InsertReceipt = typeof receipts.$inferInsert;

// ─── Performance Reviews ──────────────────────────────────────────────────────
export const performanceReviews = mysqlTable("performance_reviews", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  reviewerId: int("reviewerId").notNull(),
  reviewPeriod: varchar("reviewPeriod", { length: 50 }).notNull(),
  reviewYear: int("reviewYear").notNull(),
  reviewType: mysqlEnum("reviewType", ["annual", "mid_year", "probation", "quarterly"]).default("annual").notNull(),
  overallRating: decimal("overallRating", { precision: 3, scale: 1 }),
  workQualityRating: decimal("workQualityRating", { precision: 3, scale: 1 }),
  productivityRating: decimal("productivityRating", { precision: 3, scale: 1 }),
  teamworkRating: decimal("teamworkRating", { precision: 3, scale: 1 }),
  communicationRating: decimal("communicationRating", { precision: 3, scale: 1 }),
  initiativeRating: decimal("initiativeRating", { precision: 3, scale: 1 }),
  attendanceRating: decimal("attendanceRating", { precision: 3, scale: 1 }),
  strengths: text("strengths"),
  areasForImprovement: text("areasForImprovement"),
  goals: text("goals"),
  reviewerComments: text("reviewerComments"),
  employeeComments: text("employeeComments"),
  status: mysqlEnum("status", ["draft", "submitted", "acknowledged", "completed"]).default("draft").notNull(),
  submittedAt: timestamp("submittedAt"),
  acknowledgedAt: timestamp("acknowledgedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PerformanceReview = typeof performanceReviews.$inferSelect;
export type InsertPerformanceReview = typeof performanceReviews.$inferInsert;

// ─── Announcements ────────────────────────────────────────────────────────────
export const announcements = mysqlTable("announcements", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  targetRole: varchar("targetRole", { length: 50 }),
  isActive: boolean("isActive").default(true).notNull(),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Announcement = typeof announcements.$inferSelect;
export type InsertAnnouncement = typeof announcements.$inferInsert;
