import { useMemo, useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { Receipt, Eye, Printer, Building2, Banknote, DollarSign, User, Calendar, FileText, CreditCard } from "lucide-react";

type ReceiptData = {
  id: number;
  receiptNumber: string;
  paymentId: number;
  employeeId: number;
  payrollPeriodId?: number | null;
  amount?: string | number | null;
  paymentMethod?: string | null;
  paymentDate?: string | Date | null;
  issuedAt?: string | Date | null;
  issuedBy?: number | null;
  notes?: string | null;
  createdAt?: string | Date | null;
  paymentReferenceNumber?: string | null;
  paymentBankName?: string | null;
  paymentAccountNumber?: string | null;
  employeeNumber?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  middleName?: string | null;
  departmentName?: string | null;
  positionTitle?: string | null;
  kraPin?: string | null;
  nhifNumber?: string | null;
  nssfNumber?: string | null;
  employeeBankName?: string | null;
  employeeBankAccountNumber?: string | null;
  employeeBankBranch?: string | null;
  payrollPeriodName?: string | null;
  payrollMonth?: number | null;
  payrollYear?: number | null;
  payrollStartDate?: string | Date | null;
  payrollEndDate?: string | Date | null;
  payrollRecordId?: number | null;
  basicSalary?: string | number | null;
  houseAllowance?: string | number | null;
  transportAllowance?: string | number | null;
  medicalAllowance?: string | number | null;
  otherAllowances?: string | number | null;
  grossSalary?: string | number | null;
  payeTax?: string | number | null;
  nhifDeduction?: string | number | null;
  nssfDeduction?: string | number | null;
  loanDeduction?: string | number | null;
  otherDeductions?: string | number | null;
  totalDeductions?: string | number | null;
  netSalary?: string | number | null;
  daysWorked?: number | null;
};

const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const methodClass: Record<string, string> = {
  bank_transfer: "bg-blue-100 text-blue-800",
  cash: "bg-emerald-100 text-emerald-800",
  mobile_money: "bg-orange-100 text-orange-800",
  cheque: "bg-amber-100 text-amber-800",
};

function toAmount(value: unknown) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function money(value: unknown) {
  return `KES ${toAmount(value).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function dateLabel(value: unknown, long = false) {
  if (!value) return "-";
  const d = new Date(value as any);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-KE", long ? { year: "numeric", month: "long", day: "numeric" } : undefined);
}

function methodLabel(value?: string | null) {
  if (!value) return "N/A";
  return value.replace(/_/g, " ").replace(/\b\w/g, s => s.toUpperCase());
}

function employeeName(receipt: ReceiptData) {
  const name = [receipt.firstName, receipt.middleName, receipt.lastName].filter(Boolean).join(" ").trim();
  return name || `Employee #${receipt.employeeId}`;
}

function periodLabel(receipt: ReceiptData) {
  if (receipt.payrollPeriodName) return receipt.payrollPeriodName;
  if (receipt.payrollMonth && receipt.payrollYear) {
    return `${monthNames[Math.max(0, Math.min(11, receipt.payrollMonth - 1))]} ${receipt.payrollYear}`;
  }
  if (receipt.payrollPeriodId) return `Period #${receipt.payrollPeriodId}`;
  return "Not linked";
}

function bankName(receipt: ReceiptData) {
  return receipt.paymentBankName || receipt.employeeBankName || "-";
}

function accountNumber(receipt: ReceiptData) {
  return receipt.paymentAccountNumber || receipt.employeeBankAccountNumber || "-";
}

function breakdown(receipt: ReceiptData) {
  const basic = toAmount(receipt.basicSalary);
  const house = toAmount(receipt.houseAllowance);
  const transport = toAmount(receipt.transportAllowance);
  const medical = toAmount(receipt.medicalAllowance);
  const otherAllowances = toAmount(receipt.otherAllowances);
  const gross = toAmount(receipt.grossSalary) || basic + house + transport + medical + otherAllowances;

  const paye = toAmount(receipt.payeTax);
  const nhif = toAmount(receipt.nhifDeduction);
  const nssf = toAmount(receipt.nssfDeduction);
  const loan = toAmount(receipt.loanDeduction);
  const otherDed = toAmount(receipt.otherDeductions);
  const totalDed = toAmount(receipt.totalDeductions) || paye + nhif + nssf + loan + otherDed;

  const net = toAmount(receipt.netSalary) || toAmount(receipt.amount) || Math.max(0, gross - totalDed);

  return { basic, house, transport, medical, otherAllowances, gross, paye, nhif, nssf, loan, otherDed, totalDed, net };
}

function printHtml(receipt: ReceiptData) {
  const b = breakdown(receipt);
  const renderRows = (rows: Array<[string, number]>) =>
    rows.map(([name, value]) => `<tr><td>${name}</td><td style="text-align:right;font-weight:700">${money(value)}</td></tr>`).join("");

  const earningsRows = renderRows([
    ["Basic Salary", b.basic],
    ["House Allowance", b.house],
    ["Transport Allowance", b.transport],
    ["Medical Allowance", b.medical],
    ["Other Allowances", b.otherAllowances],
    ["Gross Earnings", b.gross],
  ]);

  const deductionRows = renderRows([
    ["PAYE", b.paye],
    ["NHIF", b.nhif],
    ["NSSF", b.nssf],
    ["Loan Deduction", b.loan],
    ["Other Deductions", b.otherDed],
    ["Total Deductions", b.totalDed],
  ]);

  return `<!doctype html><html><head><title>${receipt.receiptNumber}</title><style>
  body{font-family:Arial,sans-serif;padding:24px;color:#0f172a} .head{background:#0f172a;color:#fff;padding:18px;border-radius:10px}
  .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:12px} .card{border:1px solid #cbd5e1;border-radius:10px;padding:10px}
  .title{font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px}
  .line{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0;font-size:12px}
  table{width:100%;border-collapse:collapse;font-size:12px} th,td{border-bottom:1px solid #e2e8f0;padding:7px} th{text-align:left;background:#f1f5f9}
  .money{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px} .net{margin-top:12px;padding:12px;border:1px solid #93c5fd;background:#eff6ff;border-radius:10px}
  </style></head><body>
  <div class="head"><h2 style="margin:0">COUNTY GOVERNMENT OF NYERI</h2><div>Professional Payroll Receipt</div><div style="margin-top:6px">Receipt No: <b>${receipt.receiptNumber}</b></div></div>
  <div class="grid">
    <div class="card"><div class="title">Employee</div><div class="line"><span>Name</span><b>${employeeName(receipt)}</b></div><div class="line"><span>Number</span><b>${receipt.employeeNumber || "-"}</b></div><div class="line"><span>Department</span><b>${receipt.departmentName || "-"}</b></div><div class="line"><span>Position</span><b>${receipt.positionTitle || "-"}</b></div></div>
    <div class="card"><div class="title">Payroll Period</div><div class="line"><span>Period</span><b>${periodLabel(receipt)}</b></div><div class="line"><span>Range</span><b>${dateLabel(receipt.payrollStartDate)} - ${dateLabel(receipt.payrollEndDate)}</b></div><div class="line"><span>Days Worked</span><b>${receipt.daysWorked ?? "-"}</b></div><div class="line"><span>Record</span><b>${receipt.payrollRecordId ?? "-"}</b></div></div>
    <div class="card"><div class="title">Payment</div><div class="line"><span>Method</span><b>${methodLabel(receipt.paymentMethod)}</b></div><div class="line"><span>Date</span><b>${dateLabel(receipt.paymentDate, true)}</b></div><div class="line"><span>Reference</span><b>${receipt.paymentReferenceNumber || "-"}</b></div><div class="line"><span>Issued</span><b>${dateLabel(receipt.issuedAt ?? receipt.createdAt, true)}</b></div></div>
  </div>
  <div class="money"><div class="card"><div class="title">Earnings</div><table><thead><tr><th>Description</th><th style="text-align:right">Amount</th></tr></thead><tbody>${earningsRows}</tbody></table></div><div class="card"><div class="title">Deductions</div><table><thead><tr><th>Description</th><th style="text-align:right">Amount</th></tr></thead><tbody>${deductionRows}</tbody></table></div></div>
  <div class="net"><div class="title" style="color:#1d4ed8">Net Salary Paid</div><div style="font-size:28px;font-weight:800">${money(b.net)}</div></div>
  <div class="grid">
    <div class="card"><div class="title">Bank Details</div><div class="line"><span>Bank</span><b>${bankName(receipt)}</b></div><div class="line"><span>Account</span><b>${accountNumber(receipt)}</b></div><div class="line"><span>Branch</span><b>${receipt.employeeBankBranch || "-"}</b></div></div>
    <div class="card"><div class="title">Statutory</div><div class="line"><span>KRA PIN</span><b>${receipt.kraPin || "-"}</b></div><div class="line"><span>NHIF</span><b>${receipt.nhifNumber || "-"}</b></div><div class="line"><span>NSSF</span><b>${receipt.nssfNumber || "-"}</b></div></div>
    <div class="card"><div class="title">Audit</div><div class="line"><span>Receipt ID</span><b>${receipt.id}</b></div><div class="line"><span>Payment ID</span><b>${receipt.paymentId}</b></div><div class="line"><span>Issued By</span><b>${receipt.issuedBy ?? "-"}</b></div></div>
  </div>
  </body></html>`;
}

export default function Receipts() {
  const [viewReceipt, setViewReceipt] = useState<ReceiptData | null>(null);

  const auth = trpc.auth.me.useQuery();
  const resolved = !auth.isLoading;
  const canViewAll = ["admin", "hr_admin", "finance"].includes(auth.data?.role ?? "");

  const allQuery = trpc.receipts.list.useQuery({}, { enabled: resolved && canViewAll });
  const mineQuery = trpc.receipts.myReceipts.useQuery(undefined, { enabled: resolved && !canViewAll });

  const allReceipts = useMemo(() => {
    if (!resolved) return [] as ReceiptData[];
    return ((canViewAll ? allQuery.data : mineQuery.data) ?? []) as ReceiptData[];
  }, [resolved, canViewAll, allQuery.data, mineQuery.data]);

  const loading = auth.isLoading || (canViewAll ? allQuery.isLoading : mineQuery.isLoading);

  const stats = useMemo(() => {
    const totalPaid = allReceipts.reduce((sum, receipt) => sum + breakdown(receipt).net, 0);
    const totalDeductions = allReceipts.reduce((sum, receipt) => sum + breakdown(receipt).totalDed, 0);
    return {
      totalPaid,
      totalDeductions,
      bankTransfers: allReceipts.filter(r => r.paymentMethod === "bank_transfer").length,
      cashPayments: allReceipts.filter(r => r.paymentMethod === "cash").length,
    };
  }, [allReceipts]);

  const onPrint = (receipt: ReceiptData) => {
    const popup = window.open("", "_blank");
    if (!popup) return;
    popup.document.open();
    popup.document.write(printHtml(receipt));
    popup.document.close();
    popup.focus();
    setTimeout(() => popup.print(), 250);
  };

  const viewBreakdown = viewReceipt ? breakdown(viewReceipt) : null;

  return (
    <HRMSLayout title="Receipts">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Professional Payroll Receipts</h2>
          <p className="text-muted-foreground text-sm">Includes full employee details, statutory data, and complete deductions breakdown.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card><CardContent className="p-5"><p className="text-xs text-muted-foreground">Total Receipts</p><p className="text-2xl font-bold mt-1">{allReceipts.length}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs text-muted-foreground">Net Paid</p><p className="text-2xl font-bold mt-1">{money(stats.totalPaid)}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs text-muted-foreground">Deductions</p><p className="text-2xl font-bold mt-1">{money(stats.totalDeductions)}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs text-muted-foreground">Payment Split</p><p className="text-sm font-semibold mt-2">{stats.bankTransfers} Bank | {stats.cashPayments} Cash</p></CardContent></Card>
        </div>

        <Card className="border-border">
          <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Receipt Register</CardTitle></CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="text-center py-12 text-muted-foreground">Loading receipts...</div>
            ) : allReceipts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p>No receipts generated yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Receipt</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Employee</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden lg:table-cell">Period</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Method</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Deductions</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Net Paid</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allReceipts.map(receipt => {
                      const b = breakdown(receipt);
                      return (
                        <tr key={receipt.id} className="border-b border-border/50 hover:bg-muted/20">
                          <td className="px-4 py-3"><div className="font-mono text-xs bg-muted px-2 py-1 rounded inline-block">{receipt.receiptNumber}</div></td>
                          <td className="px-4 py-3"><p className="font-medium">{employeeName(receipt)}</p><p className="text-xs text-muted-foreground">{receipt.employeeNumber || `ID ${receipt.employeeId}`}</p></td>
                          <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{periodLabel(receipt)}</td>
                          <td className="px-4 py-3 hidden md:table-cell"><Badge className={`text-xs ${methodClass[receipt.paymentMethod ?? ""] ?? "bg-gray-100 text-gray-700"}`}>{methodLabel(receipt.paymentMethod)}</Badge></td>
                          <td className="px-4 py-3 text-right font-medium hidden md:table-cell">{money(b.totalDed)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{money(b.net)}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex gap-1 justify-end">
                              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setViewReceipt(receipt)}><Eye className="w-3.5 h-3.5" /></Button>
                              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => onPrint(receipt)}><Printer className="w-3.5 h-3.5" /></Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!viewReceipt} onOpenChange={() => setViewReceipt(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Receipt className="w-4 h-4" />Professional Receipt Preview</DialogTitle>
          </DialogHeader>
          {viewReceipt && viewBreakdown && (
            <div className="space-y-4">
              <div className="border border-border rounded-xl overflow-hidden">
                <div className="bg-slate-900 text-white p-5">
                  <p className="font-bold">COUNTY GOVERNMENT OF NYERI</p>
                  <p className="text-xs opacity-80">Human Resource Management System</p>
                  <p className="text-xs font-mono mt-2">{viewReceipt.receiptNumber}</p>
                </div>
                <div className="p-5 space-y-5">
                  <div className="grid gap-4 md:grid-cols-3">
                    <Card><CardContent className="p-4 space-y-1"><div className="text-xs text-muted-foreground uppercase flex items-center gap-2"><User className="w-3.5 h-3.5" />Employee</div><p className="font-semibold text-sm">{employeeName(viewReceipt)}</p><p className="text-xs text-muted-foreground">{viewReceipt.employeeNumber || `ID ${viewReceipt.employeeId}`}</p><p className="text-xs text-muted-foreground">{viewReceipt.departmentName || "-"} | {viewReceipt.positionTitle || "-"}</p></CardContent></Card>
                    <Card><CardContent className="p-4 space-y-1"><div className="text-xs text-muted-foreground uppercase flex items-center gap-2"><Calendar className="w-3.5 h-3.5" />Period</div><p className="font-semibold text-sm">{periodLabel(viewReceipt)}</p><p className="text-xs text-muted-foreground">{dateLabel(viewReceipt.payrollStartDate)} - {dateLabel(viewReceipt.payrollEndDate)}</p><p className="text-xs text-muted-foreground">Days Worked: {viewReceipt.daysWorked ?? "-"}</p></CardContent></Card>
                    <Card><CardContent className="p-4 space-y-1"><div className="text-xs text-muted-foreground uppercase flex items-center gap-2"><Banknote className="w-3.5 h-3.5" />Payment</div><p className="font-semibold text-sm">{methodLabel(viewReceipt.paymentMethod)}</p><p className="text-xs text-muted-foreground">Date: {dateLabel(viewReceipt.paymentDate)}</p><p className="text-xs text-muted-foreground">Ref: {viewReceipt.paymentReferenceNumber || "-"}</p></CardContent></Card>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-2"><DollarSign className="w-3.5 h-3.5" />Earnings</CardTitle></CardHeader>
                      <CardContent className="pt-0 space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-muted-foreground">Basic Salary</span><span className="font-medium">{money(viewBreakdown.basic)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">House Allowance</span><span className="font-medium">{money(viewBreakdown.house)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Transport Allowance</span><span className="font-medium">{money(viewBreakdown.transport)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Medical Allowance</span><span className="font-medium">{money(viewBreakdown.medical)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Other Allowances</span><span className="font-medium">{money(viewBreakdown.otherAllowances)}</span></div>
                        <div className="flex justify-between font-semibold border-t pt-2"><span>Gross Earnings</span><span>{money(viewBreakdown.gross)}</span></div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-2"><FileText className="w-3.5 h-3.5" />Deductions</CardTitle></CardHeader>
                      <CardContent className="pt-0 space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-muted-foreground">PAYE</span><span className="font-medium">{money(viewBreakdown.paye)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">NHIF</span><span className="font-medium">{money(viewBreakdown.nhif)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">NSSF</span><span className="font-medium">{money(viewBreakdown.nssf)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Loan Deduction</span><span className="font-medium">{money(viewBreakdown.loan)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Other Deductions</span><span className="font-medium">{money(viewBreakdown.otherDed)}</span></div>
                        <div className="flex justify-between font-semibold border-t pt-2"><span>Total Deductions</span><span>{money(viewBreakdown.totalDed)}</span></div>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 text-center">
                    <p className="text-xs uppercase tracking-[0.2em] text-blue-700">Net Salary Paid</p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">{money(viewBreakdown.net)}</p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <Card><CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-2"><Building2 className="w-3.5 h-3.5" />Bank</CardTitle></CardHeader><CardContent className="pt-0 text-sm space-y-1"><p><span className="text-muted-foreground">Bank:</span> {bankName(viewReceipt)}</p><p><span className="text-muted-foreground">Account:</span> {accountNumber(viewReceipt)}</p><p><span className="text-muted-foreground">Branch:</span> {viewReceipt.employeeBankBranch || "-"}</p></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-2"><CreditCard className="w-3.5 h-3.5" />Statutory</CardTitle></CardHeader><CardContent className="pt-0 text-sm space-y-1"><p><span className="text-muted-foreground">KRA PIN:</span> {viewReceipt.kraPin || "-"}</p><p><span className="text-muted-foreground">NHIF:</span> {viewReceipt.nhifNumber || "-"}</p><p><span className="text-muted-foreground">NSSF:</span> {viewReceipt.nssfNumber || "-"}</p></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-wide text-muted-foreground">Audit</CardTitle></CardHeader><CardContent className="pt-0 text-sm space-y-1"><p><span className="text-muted-foreground">Receipt ID:</span> {viewReceipt.id}</p><p><span className="text-muted-foreground">Payment ID:</span> {viewReceipt.paymentId}</p><p><span className="text-muted-foreground">Issued:</span> {dateLabel(viewReceipt.issuedAt ?? viewReceipt.createdAt, true)}</p></CardContent></Card>
                  </div>
                </div>
              </div>
              <Button className="w-full gap-2" onClick={() => onPrint(viewReceipt)}><Printer className="w-4 h-4" />Print / Save Professional Receipt</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </HRMSLayout>
  );
}
