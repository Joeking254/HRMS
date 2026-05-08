import { useEffect, useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { CreditCard, Plus, CheckCircle, Banknote, Building2, Receipt } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "wouter";

const methodColors: Record<string, string> = {
  bank_transfer: "bg-blue-100 text-blue-800",
  cash: "bg-emerald-100 text-emerald-800",
  mobile_money: "bg-purple-100 text-purple-800",
  cheque: "bg-amber-100 text-amber-800",
};

const methodIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  bank_transfer: Building2,
  cash: Banknote,
  mobile_money: CreditCard,
  cheque: Receipt,
};

type PaymentMethod = "bank_transfer" | "cash" | "mobile_money" | "cheque";

function normalizePaymentMethod(value: unknown): PaymentMethod | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (
    normalized === "bank_transfer" ||
    normalized === "cash" ||
    normalized === "mobile_money" ||
    normalized === "cheque"
  ) {
    return normalized;
  }
  return null;
}

export default function Payments() {
  const [payOpen, setPayOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const today = new Date().toISOString().split("T")[0] ?? "";

  const { data: payments, refetch } = trpc.payments.list.useQuery({});
  const { data: employees } = trpc.employees.list.useQuery({});
  const { data: departments } = trpc.departments.list.useQuery();
  const { data: periods } = trpc.payroll.periods.useQuery();
  const payForm = useForm<any>({
    defaultValues: {
      paymentMethod: "bank_transfer",
      paymentDate: today,
    },
  });
  const bulkForm = useForm<any>({
    defaultValues: {
      paymentMethod: "bank_transfer",
      paymentDate: today,
    },
  });
  const selectedEmployeeId = parseInt(payForm.watch("employeeId") ?? "", 10);
  const selectedPeriodId = parseInt(payForm.watch("payrollPeriodId") ?? "", 10);
  const selectedEmployee = Number.isFinite(selectedEmployeeId)
    ? employees?.find(e => e.id === selectedEmployeeId)
    : undefined;
  const { data: selectedPeriodRecords } = trpc.payroll.records.useQuery(
    { periodId: Number.isFinite(selectedPeriodId) ? selectedPeriodId : 0 },
    { enabled: Number.isFinite(selectedPeriodId) }
  );

  const createPayment = trpc.payments.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Payment processed! Receipt: ${(data as any).receiptNumber}`);
      setPayOpen(false);
      refetch();
      payForm.reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkPay = trpc.payments.processAllForPeriod.useMutation({
    onSuccess: (data: any) => {
      toast.success(`Bulk payment: ${data.processed} employees paid`);
      setBulkOpen(false);
      refetch();
      bulkForm.reset();
    },
    onError: (e: any) => toast.error(e.message),
  });

  useEffect(() => {
    if (!selectedEmployee) return;
    payForm.setValue("bankName", selectedEmployee.bankName ?? "");
    payForm.setValue("accountNumber", selectedEmployee.bankAccountNumber ?? "");

    if (!Number.isFinite(selectedPeriodId)) {
      payForm.setValue(
        "amount",
        selectedEmployee.basicSalary ? String(selectedEmployee.basicSalary) : ""
      );
      return;
    }

    const payrollRecord = selectedPeriodRecords?.find(
      record => record.employeeId === selectedEmployee.id
    );
    if (!payrollRecord) return;
    const preferredAmount = payrollRecord.netSalary ?? payrollRecord.basicSalary;
    if (preferredAmount) {
      payForm.setValue("amount", String(preferredAmount));
    }
  }, [
    selectedEmployee?.id,
    selectedEmployee?.bankName,
    selectedEmployee?.bankAccountNumber,
    selectedEmployee?.basicSalary,
    selectedPeriodId,
    selectedPeriodRecords,
    payForm,
  ]);

  const totalPaid = payments?.reduce((sum, p) => sum + parseFloat(p.amount?.toString() ?? "0"), 0) ?? 0;
  const bankTotal = payments?.filter(p => p.paymentMethod === "bank_transfer").reduce((sum, p) => sum + parseFloat(p.amount?.toString() ?? "0"), 0) ?? 0;
  const cashTotal = payments?.filter(p => p.paymentMethod === "cash").reduce((sum, p) => sum + parseFloat(p.amount?.toString() ?? "0"), 0) ?? 0;

  return (
    <HRMSLayout title="Payments">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Payment Processing</h2>
            <p className="text-muted-foreground text-sm">Process salary payments via bank transfer or cash</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><CheckCircle className="w-4 h-4 mr-2" />Bulk Pay</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Bulk Payment Processing</DialogTitle></DialogHeader>
                <form
                  onSubmit={bulkForm.handleSubmit(data => {
                    const paymentMethod = normalizePaymentMethod(data.paymentMethod);
                    if (!paymentMethod) {
                      toast.error("Invalid payment method selected.");
                      return;
                    }

                    const departmentId =
                      data.departmentId && data.departmentId !== "all"
                        ? parseInt(data.departmentId, 10)
                        : undefined;

                    bulkPay.mutate({
                      ...data,
                      periodId: parseInt(data.periodId, 10),
                      departmentId,
                      paymentMethod,
                    });
                  })}
                  className="space-y-4"
                >
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                    This will process all pending payroll records for the selected period. You can scope this to one department.
                  </div>
                  <div className="space-y-1">
                    <Label>Payroll Period *</Label>
                    <Select onValueChange={(v) => bulkForm.setValue("periodId", v)}>
                      <SelectTrigger><SelectValue placeholder="Select period" /></SelectTrigger>
                      <SelectContent>
                        {periods?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Department</Label>
                    <Select
                      value={bulkForm.watch("departmentId") ?? "all"}
                      onValueChange={v =>
                        bulkForm.setValue("departmentId", v, {
                          shouldDirty: true,
                          shouldTouch: true,
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger><SelectValue placeholder="All departments" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Departments</SelectItem>
                        {departments?.map(d => (
                          <SelectItem key={d.id} value={d.id.toString()}>
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Payment Method *</Label>
                    <Select
                      value={bulkForm.watch("paymentMethod")}
                      onValueChange={v =>
                        bulkForm.setValue("paymentMethod", v, {
                          shouldDirty: true,
                          shouldTouch: true,
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="mobile_money">Mobile Money</SelectItem>
                        <SelectItem value="cheque">Cheque</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Payment Date *</Label>
                    <Input {...bulkForm.register("paymentDate", { required: true })} type="date" />
                  </div>
                  <div className="flex gap-3">
                    <Button type="submit" disabled={bulkPay.isPending} className="flex-1">
                      {bulkPay.isPending ? "Processing..." : "Process Bulk Payment"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>Cancel</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={payOpen} onOpenChange={setPayOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4 mr-2" />New Payment</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Process Individual Payment</DialogTitle></DialogHeader>
                <form
                  onSubmit={payForm.handleSubmit(data => {
                    const paymentMethod = normalizePaymentMethod(data.paymentMethod);
                    if (!paymentMethod) {
                      toast.error("Invalid payment method selected.");
                      return;
                    }

                    createPayment.mutate({
                      ...data,
                      employeeId: parseInt(data.employeeId, 10),
                      payrollPeriodId: data.payrollPeriodId
                        ? parseInt(data.payrollPeriodId, 10)
                        : undefined,
                      amount: String(data.amount),
                      paymentMethod,
                    });
                  })}
                  className="space-y-4"
                >
                  <div className="space-y-1">
                    <Label>Employee *</Label>
                    <Select
                      value={payForm.watch("employeeId")}
                      onValueChange={v =>
                        payForm.setValue("employeeId", v, {
                          shouldDirty: true,
                          shouldTouch: true,
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                      <SelectContent>
                        {employees?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName} — {e.employeeNumber}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Payroll Period</Label>
                    <Select
                      value={payForm.watch("payrollPeriodId")}
                      onValueChange={v =>
                        payForm.setValue("payrollPeriodId", v, {
                          shouldDirty: true,
                          shouldTouch: true,
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger><SelectValue placeholder="Select period (optional)" /></SelectTrigger>
                      <SelectContent>
                        {periods?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Amount (KES) *</Label>
                    <Input {...payForm.register("amount", { required: true })} type="number" placeholder="50000" />
                  </div>
                  <div className="space-y-1">
                    <Label>Payment Method *</Label>
                    <Select
                      value={payForm.watch("paymentMethod")}
                      onValueChange={v =>
                        payForm.setValue("paymentMethod", v, {
                          shouldDirty: true,
                          shouldTouch: true,
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="cheque">Cheque</SelectItem>
                        <SelectItem value="mobile_money">Mobile Money</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Payment Date *</Label>
                    <Input {...payForm.register("paymentDate", { required: true })} type="date" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Bank Name</Label>
                      <Input {...payForm.register("bankName")} placeholder="Equity Bank" />
                    </div>
                    <div className="space-y-1">
                      <Label>Account Number</Label>
                      <Input {...payForm.register("accountNumber")} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Description</Label>
                    <Textarea {...payForm.register("description")} rows={2} placeholder="Payment description..." />
                  </div>
                  <div className="flex gap-3">
                    <Button type="submit" disabled={createPayment.isPending} className="flex-1">
                      {createPayment.isPending ? "Processing..." : "Process Payment"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>Cancel</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "Total Payments", value: `KES ${totalPaid.toLocaleString()}`, sub: `${payments?.length ?? 0} transactions`, icon: CreditCard, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Bank Transfers", value: `KES ${bankTotal.toLocaleString()}`, sub: `${payments?.filter(p => p.paymentMethod === "bank_transfer").length ?? 0} transactions`, icon: Building2, color: "text-purple-600", bg: "bg-purple-50" },
            { label: "Cash Payments", value: `KES ${cashTotal.toLocaleString()}`, sub: `${payments?.filter(p => p.paymentMethod === "cash").length ?? 0} transactions`, icon: Banknote, color: "text-emerald-600", bg: "bg-emerald-50" },
          ].map(stat => (
            <Card key={stat.label} className="border-border">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="text-xl font-bold text-foreground mt-1">{stat.value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{stat.sub}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Payments Table */}
        <Card className="border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Payment History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!payments || payments.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <CreditCard className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p>No payments processed yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Employee</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Method</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Amount</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden lg:table-cell">Date</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((pay) => {
                      const MethodIcon = methodIcons[pay.paymentMethod] ?? CreditCard;
                      return (
                        <tr key={pay.id} className="border-b border-border/50 hover:bg-muted/20">
                          <td className="px-4 py-3 font-medium text-foreground">Employee #{pay.employeeId}</td>
                          <td className="px-4 py-3 hidden md:table-cell">
                            <div className="flex items-center gap-2">
                              <MethodIcon className="w-3.5 h-3.5 text-muted-foreground" />
                              <Badge className={`text-xs ${methodColors[pay.paymentMethod] ?? "bg-gray-100 text-gray-700"}`}>
                                {pay.paymentMethod.replace("_", " ")}
                              </Badge>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-foreground">KES {parseFloat(pay.amount?.toString() ?? "0").toLocaleString()}</td>
                          <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell">{new Date(pay.paymentDate).toLocaleDateString()}</td>
                          <td className="px-4 py-3">
                            <Badge className={pay.status === "completed" ? "bg-emerald-100 text-emerald-800 text-xs" : "bg-amber-100 text-amber-800 text-xs"}>
                              {pay.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {pay.receiptGenerated && (
                              <Link href="/receipts">
                                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                                  <Receipt className="w-3.5 h-3.5 mr-1" />View
                                </Button>
                              </Link>
                            )}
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
    </HRMSLayout>
  );
}
