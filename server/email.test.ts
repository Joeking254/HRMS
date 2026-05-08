import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { isEmailConfigured, sendPayslipEmail, sendBulkPayslips, type PayslipEmailData } from "./email";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const samplePayslip: PayslipEmailData = {
  employeeName: "Jane Wanjiku",
  employeeNumber: "NYR-001",
  employeeEmail: "jane.wanjiku@example.com",
  department: "Finance",
  position: "Senior Accountant",
  payPeriod: "March 2026",
  paymentDate: "31/03/2026",
  basicSalary: 80000,
  houseAllowance: 12000,
  transportAllowance: 8000,
  medicalAllowance: 4000,
  otherAllowances: 0,
  grossSalary: 104000,
  payeTax: 22600,
  nhifDeduction: 1700,
  nssfDeduction: 2160,
  otherDeductions: 0,
  totalDeductions: 26460,
  netSalary: 77540,
  paymentMethod: "bank_transfer",
  receiptNumber: "RCP-2026-001",
};

// ─── isEmailConfigured ────────────────────────────────────────────────────────

describe("isEmailConfigured", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("returns false when SMTP env vars are missing", () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    expect(isEmailConfigured()).toBe(false);
  });

  it("returns false when only SMTP_HOST is set", () => {
    process.env.SMTP_HOST = "smtp.gmail.com";
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    expect(isEmailConfigured()).toBe(false);
  });

  it("returns true when all required SMTP vars are set", () => {
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_USER = "hr@nyericounty.go.ke";
    process.env.SMTP_PASS = "secret";
    expect(isEmailConfigured()).toBe(true);
  });
});

// ─── sendPayslipEmail ─────────────────────────────────────────────────────────

describe("sendPayslipEmail", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("returns skipped=true when SMTP is not configured", async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const result = await sendPayslipEmail(samplePayslip);
    expect(result.success).toBe(false);
    expect(result.skipped).toBe(true);
    expect(result.reason).toContain("SMTP not configured");
  });

  it("returns skipped=true when employee has no email", async () => {
    // SMTP must be configured first so the email check is reached
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_USER = "hr@test.com";
    process.env.SMTP_PASS = "test-password";
    const noEmailPayslip = { ...samplePayslip, employeeEmail: "" };
    const result = await sendPayslipEmail(noEmailPayslip);
    expect(result.success).toBe(false);
    expect(result.skipped).toBe(true);
    expect(result.reason).toContain("no email address");
  });
});

// ─── sendBulkPayslips ─────────────────────────────────────────────────────────

describe("sendBulkPayslips", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("counts skipped correctly when SMTP is not configured", async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const payslips = [
      { employeeId: 1, ...samplePayslip },
      { employeeId: 2, ...samplePayslip, employeeName: "John Kamau", employeeEmail: "john@example.com" },
      { employeeId: 3, ...samplePayslip, employeeName: "Mary Njeri", employeeEmail: "" },
    ];

    const result = await sendBulkPayslips(payslips);
    expect(result.sent).toBe(0);
    expect(result.skipped).toBe(3); // all skipped because SMTP not configured
    expect(result.failed).toBe(0);
    expect(result.details).toHaveLength(3);
  });

  it("counts skipped for employees with no email even when SMTP configured", async () => {
    // SMTP configured but employee has no email
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_USER = "hr@test.com";
    process.env.SMTP_PASS = "test";

    const payslips = [
      { employeeId: 1, ...samplePayslip, employeeEmail: "" },
    ];

    const result = await sendBulkPayslips(payslips);
    expect(result.skipped).toBe(1);
    expect(result.sent).toBe(0);
  });

  it("returns correct structure with details array", async () => {
    delete process.env.SMTP_HOST;

    const payslips = [{ employeeId: 1, ...samplePayslip }];
    const result = await sendBulkPayslips(payslips);

    expect(result).toHaveProperty("sent");
    expect(result).toHaveProperty("skipped");
    expect(result).toHaveProperty("failed");
    expect(result).toHaveProperty("details");
    expect(Array.isArray(result.details)).toBe(true);
    expect(result.details[0]).toHaveProperty("employeeId");
    expect(result.details[0]).toHaveProperty("employeeName");
    expect(result.details[0]).toHaveProperty("result");
  });
});
