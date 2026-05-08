import nodemailer from "nodemailer";

// ─── Transport ───────────────────────────────────────────────────────────────

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT ?? "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null; // SMTP not configured yet
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });
}

export function isEmailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

// ─── Payslip HTML Template ───────────────────────────────────────────────────

export interface PayslipEmailData {
  employeeName: string;
  employeeNumber: string;
  employeeEmail: string;
  department: string;
  position: string;
  payPeriod: string;
  paymentDate: string;
  basicSalary: number;
  houseAllowance: number;
  transportAllowance: number;
  medicalAllowance: number;
  otherAllowances: number;
  grossSalary: number;
  payeTax: number;
  nhifDeduction: number;
  nssfDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netSalary: number;
  paymentMethod: string;
  receiptNumber?: string;
}

function formatKES(amount: number): string {
  return `KES ${amount.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function buildPayslipHtml(data: PayslipEmailData): string {
  const rows = (label: string, value: string, bold = false, color = "#1a1a2e") =>
    `<tr>
      <td style="padding:7px 12px;font-size:13px;color:#555;border-bottom:1px solid #f0f0f0;">${label}</td>
      <td style="padding:7px 12px;font-size:13px;text-align:right;color:${color};font-weight:${bold ? "700" : "400"};border-bottom:1px solid #f0f0f0;">${value}</td>
    </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Payslip – ${data.payPeriod}</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:#1a1a2e;padding:28px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="margin:0;color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.5px;">COUNTY GOVERNMENT OF NYERI</p>
                    <p style="margin:4px 0 0;color:rgba(255,255,255,0.6);font-size:12px;letter-spacing:1px;text-transform:uppercase;">Human Resources Management System</p>
                  </td>
                  <td align="right">
                    <p style="margin:0;color:#b8860b;font-size:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">PAYSLIP</p>
                    <p style="margin:4px 0 0;color:rgba(255,255,255,0.5);font-size:11px;">${data.payPeriod}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Employee Info -->
          <tr>
            <td style="padding:24px 32px 0;background:#fafafa;border-bottom:1px solid #e8e8e8;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-bottom:16px;">
                    <p style="margin:0;font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;">Employee Details</p>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding-bottom:16px;vertical-align:top;">
                    <p style="margin:0;font-size:18px;font-weight:700;color:#1a1a2e;">${data.employeeName}</p>
                    <p style="margin:4px 0 0;font-size:12px;color:#777;">${data.position}</p>
                    <p style="margin:2px 0 0;font-size:12px;color:#777;">${data.department}</p>
                  </td>
                  <td width="50%" align="right" style="padding-bottom:16px;vertical-align:top;">
                    <p style="margin:0;font-size:12px;color:#777;">Employee No: <strong style="color:#1a1a2e;">${data.employeeNumber}</strong></p>
                    <p style="margin:4px 0 0;font-size:12px;color:#777;">Payment Date: <strong style="color:#1a1a2e;">${data.paymentDate}</strong></p>
                    <p style="margin:4px 0 0;font-size:12px;color:#777;">Method: <strong style="color:#1a1a2e;">${data.paymentMethod.replace("_", " ").toUpperCase()}</strong></p>
                    ${data.receiptNumber ? `<p style="margin:4px 0 0;font-size:12px;color:#777;">Receipt: <strong style="color:#1a1a2e;">${data.receiptNumber}</strong></p>` : ""}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Earnings -->
          <tr>
            <td style="padding:24px 32px 0;">
              <p style="margin:0 0 8px;font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Earnings</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f0f0f0;border-radius:8px;overflow:hidden;">
                ${rows("Basic Salary", formatKES(data.basicSalary))}
                ${rows("House Allowance", formatKES(data.houseAllowance))}
                ${rows("Transport Allowance", formatKES(data.transportAllowance))}
                ${rows("Medical Allowance", formatKES(data.medicalAllowance))}
                ${data.otherAllowances > 0 ? rows("Other Allowances", formatKES(data.otherAllowances)) : ""}
                ${rows("Gross Salary", formatKES(data.grossSalary), true, "#1a1a2e")}
              </table>
            </td>
          </tr>

          <!-- Deductions -->
          <tr>
            <td style="padding:20px 32px 0;">
              <p style="margin:0 0 8px;font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Statutory Deductions</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f0f0f0;border-radius:8px;overflow:hidden;">
                ${rows("PAYE (Income Tax)", formatKES(data.payeTax), false, "#dc2626")}
                ${rows("NHIF Contribution", formatKES(data.nhifDeduction), false, "#dc2626")}
                ${rows("NSSF Contribution", formatKES(data.nssfDeduction), false, "#dc2626")}
                ${data.otherDeductions > 0 ? rows("Other Deductions", formatKES(data.otherDeductions), false, "#dc2626") : ""}
                ${rows("Total Deductions", formatKES(data.totalDeductions), true, "#dc2626")}
              </table>
            </td>
          </tr>

          <!-- Net Pay -->
          <tr>
            <td style="padding:20px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a2e;border-radius:10px;overflow:hidden;">
                <tr>
                  <td style="padding:20px 24px;">
                    <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:1px;">Net Pay</p>
                    <p style="margin:6px 0 0;font-size:28px;font-weight:700;color:#ffffff;">${formatKES(data.netSalary)}</p>
                  </td>
                  <td align="right" style="padding:20px 24px;">
                    <span style="display:inline-block;border:2px solid #22c55e;color:#22c55e;padding:6px 16px;border-radius:6px;font-weight:700;font-size:13px;letter-spacing:2px;">PAID</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#fafafa;border-top:1px solid #e8e8e8;padding:16px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#aaa;">This is a computer-generated payslip and does not require a signature.</p>
              <p style="margin:4px 0 0;font-size:11px;color:#aaa;">County Government of Nyeri · hr@nyericounty.go.ke · +254 61 2030 000</p>
              <p style="margin:4px 0 0;font-size:11px;color:#ccc;">Generated on ${new Date().toLocaleDateString("en-KE", { year: "numeric", month: "long", day: "numeric" })}</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ─── Send Payslip Email ───────────────────────────────────────────────────────

export interface SendPayslipResult {
  success: boolean;
  skipped?: boolean;
  reason?: string;
  messageId?: string;
}

export async function sendPayslipEmail(data: PayslipEmailData): Promise<SendPayslipResult> {
  if (!isEmailConfigured()) {
    return { success: false, skipped: true, reason: "SMTP not configured" };
  }

  if (!data.employeeEmail) {
    return { success: false, skipped: true, reason: "Employee has no email address" };
  }

  const transport = createTransport();
  if (!transport) {
    return { success: false, skipped: true, reason: "Failed to create email transport" };
  }

  const from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "hr@nyericounty.go.ke";

  try {
    const info = await transport.sendMail({
      from: `"County Government of Nyeri – HR" <${from}>`,
      to: data.employeeEmail,
      subject: `Your Payslip for ${data.payPeriod} – County Government of Nyeri`,
      html: buildPayslipHtml(data),
      text: `Dear ${data.employeeName},\n\nPlease find your payslip for ${data.payPeriod} below.\n\nGross Salary: ${formatKES(data.grossSalary)}\nTotal Deductions: ${formatKES(data.totalDeductions)}\nNet Pay: ${formatKES(data.netSalary)}\n\nFor queries, contact HR at hr@nyericounty.go.ke.\n\nCounty Government of Nyeri`,
    });

    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    console.error("[Email] Failed to send payslip:", err?.message);
    return { success: false, reason: err?.message ?? "Unknown error" };
  }
}

// ─── Bulk Send Payslips ───────────────────────────────────────────────────────

export interface BulkPayslipResult {
  sent: number;
  skipped: number;
  failed: number;
  details: Array<{ employeeId: number; employeeName: string; result: SendPayslipResult }>;
}

export async function sendBulkPayslips(payslips: Array<{ employeeId: number } & PayslipEmailData>): Promise<BulkPayslipResult> {
  const result: BulkPayslipResult = { sent: 0, skipped: 0, failed: 0, details: [] };

  for (const payslip of payslips) {
    const res = await sendPayslipEmail(payslip);
    result.details.push({ employeeId: payslip.employeeId, employeeName: payslip.employeeName, result: res });
    if (res.success) result.sent++;
    else if (res.skipped) result.skipped++;
    else result.failed++;

    // Small delay to avoid SMTP rate limits
    if (payslips.length > 5) await new Promise(r => setTimeout(r, 200));
  }

  return result;
}
