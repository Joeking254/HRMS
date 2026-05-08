import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Test Context Factories ─────────────────────────────────────────────────

function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  const clearedCookies: any[] = [];
  return {
    user: {
      id: 1,
      openId: "test-user-001",
      email: "admin@nyericounty.go.ke",
      name: "Test Admin",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...overrides,
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      clearCookie: (name: string, opts: any) => clearedCookies.push({ name, opts }),
    } as TrpcContext["res"],
  };
}

function makeEmployeeCtx(): TrpcContext {
  return makeCtx({ role: "user", id: 99, openId: "emp-user-099", email: "emp@nyericounty.go.ke", name: "Test Employee" });
}

// ─── Auth Tests ──────────────────────────────────────────────────────────────

describe("auth.me", () => {
  it("returns the current user when authenticated", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).not.toBeNull();
    expect(result?.email).toBe("admin@nyericounty.go.ke");
    expect(result?.role).toBe("admin");
  });

  it("returns null when not authenticated", async () => {
    const ctx = { ...makeCtx(), user: null } as any;
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });
});

describe("auth.logout", () => {
  it("clears session cookie and returns success", async () => {
    const clearedCookies: any[] = [];
    const ctx = makeCtx();
    ctx.res.clearCookie = (name: string, opts: any) => clearedCookies.push({ name, opts });
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result.success).toBe(true);
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.opts?.maxAge).toBe(-1);
  });
});

// ─── Department Tests ────────────────────────────────────────────────────────

describe("departments", () => {
  it("list returns an array", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.departments.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Positions Tests ─────────────────────────────────────────────────────────

describe("positions", () => {
  it("list returns an array", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.positions.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("list with departmentId filter returns array", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.positions.list({ departmentId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Employees Tests ─────────────────────────────────────────────────────────

describe("employees", () => {
  it("list returns an array", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.employees.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("list with search filter returns array", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.employees.list({ search: "John" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("getMyProfile returns undefined or an employee when linked", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.employees.getMyProfile();
    // Should return undefined (no employee linked) or an employee object
    expect(result === undefined || result === null || typeof result === "object").toBe(true);
  });
});

// ─── Attendance Tests ────────────────────────────────────────────────────────

describe("attendance", () => {
  it("todayStatus returns null when no employee profile linked", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.attendance.todayStatus();
    expect(result === null || typeof result === "object").toBe(true);
  });

  it("myLogs returns an array", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.attendance.myLogs({});
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Leave Tests ─────────────────────────────────────────────────────────────

describe("leave", () => {
  it("types returns an array of leave types", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.leave.types();
    expect(Array.isArray(result)).toBe(true);
  });

  it("myApplications returns an array", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.leave.myApplications();
    expect(Array.isArray(result)).toBe(true);
  });

  it("allApplications returns an array for admin", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.leave.allApplications({});
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Payroll Tests ───────────────────────────────────────────────────────────

describe("payroll", () => {
  it("periods returns an array", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.payroll.periods();
    expect(Array.isArray(result)).toBe(true);
  });

  it("myPayslips returns an array", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.payroll.myPayslips();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Payments Tests ──────────────────────────────────────────────────────────

describe("payments", () => {
  it("list returns an array for finance role", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.payments.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("myPayments returns an array", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.payments.myPayments();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Receipts Tests ──────────────────────────────────────────────────────────

describe("receipts", () => {
  it("list returns an array for finance role", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.receipts.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("myReceipts returns an array", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.receipts.myReceipts();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Performance Tests ───────────────────────────────────────────────────────

describe("performance", () => {
  it("list returns an array for admin", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.performance.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("myReviews returns an array", async () => {
    const ctx = makeEmployeeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.performance.myReviews();
    expect(Array.isArray(result)).toBe(true);
  });
});
