import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { DollarSign, Plus, CheckCircle, FileText, Calculator, Users, Mail } from "lucide-react";
import { useForm } from "react-hook-form";

const statusColors: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700",
  processing: "bg-blue-100 text-blue-800",
  approved: "bg-emerald-100 text-emerald-800",
  paid: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-800",
};

export default function Payroll() {
  const [periodOpen, setPeriodOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<number | null>(null);

  const { data: periods, refetch: refetchPeriods } = trpc.payroll.periods.useQuery();
  const { data: records } = trpc.payroll.records.useQuery({ periodId: selectedPeriod ?? 0 }, { enabled: !!selectedPeriod });
  const { data: myPayslips } = trpc.payroll.myPayslips.useQuery();
  const { data: emailStatus } = trpc.payroll.emailStatus.useQuery();

  const sendPayslips = trpc.payroll.sendPayslips.useMutation({
    onSuccess: (data) => {
      if (!data.emailConfigured) {
        toast.warning("SMTP not configured. Add SMTP credentials in Settings → Secrets to enable email delivery.");
      } else {
        toast.success(`Payslips sent: ${data.sent} delivered, ${data.skipped} skipped, ${data.failed} failed`);
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const createPeriod = trpc.payroll.createPeriod.useMutation({
    onSuccess: () => { toast.success("Payroll period created"); setPeriodOpen(false); refetchPeriods(); periodForm.reset(); },
    onError: (e) => toast.error(e.message),
  });

  const processPayroll = trpc.payroll.processPayroll.useMutation({
    onSuccess: (data) => toast.success(`Processed ${(data as any).processed ?? 0} payroll records`),
    onError: (e) => toast.error(e.message),
  });

  const periodForm = useForm<any>();

  const buildPeriodPayload = (data: {
    name: string;
    startDate: string;
    endDate: string;
    paymentDate?: string;
  }) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.startDate ?? "");
    if (!match) {
      throw new Error("Invalid start date. Please select a valid period start date.");
    }

    const year = parseInt(match[1] ?? "", 10);
    const month = parseInt(match[2] ?? "", 10);

    if (!Number.isFinite(year) || !Number.isFinite(month)) {
      throw new Error("Invalid payroll period month/year.");
    }

    return {
      ...data,
      year,
      month,
    };
  };

  const activePeriod = periods?.find((p: any) => p.status === "processing" || p.status === "draft");
  const currentPeriod = selectedPeriod ? periods?.find((p: any) => p.id === selectedPeriod) : activePeriod;

  const totalGross = records?.reduce((sum, r) => sum + parseFloat(r.grossSalary?.toString() ?? "0"), 0) ?? 0;
  const totalNet = records?.reduce((sum, r) => sum + parseFloat(r.netSalary?.toString() ?? "0"), 0) ?? 0;
  const totalDeductions = records?.reduce((sum, r) => sum + parseFloat(r.totalDeductions?.toString() ?? "0"), 0) ?? 0;

  return (
    <HRMSLayout title="Payroll">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Payroll Management</h2>
            <p className="text-muted-foreground text-sm">Process salaries and manage payroll periods</p>
          </div>
          <Dialog open={periodOpen} onOpenChange={setPeriodOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />New Payroll Period</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Create Payroll Period</DialogTitle></DialogHeader>
              <form
                onSubmit={periodForm.handleSubmit(data => {
                  try {
                    createPeriod.mutate(buildPeriodPayload(data));
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "Failed to build payroll period payload"
                    );
                  }
                })}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <Label>Period Name *</Label>
                  <Input {...periodForm.register("name", { required: true })} placeholder="e.g. March 2026 Payroll" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Start Date *</Label>
                    <Input {...periodForm.register("startDate", { required: true })} type="date" />
                  </div>
                  <div className="space-y-1">
                    <Label>End Date *</Label>
                    <Input {...periodForm.register("endDate", { required: true })} type="date" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Payment Date *</Label>
                  <Input {...periodForm.register("paymentDate", { required: true })} type="date" />
                </div>
                <div className="flex gap-3">
                  <Button type="submit" disabled={createPeriod.isPending} className="flex-1">
                    {createPeriod.isPending ? "Creating..." : "Create Period"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setPeriodOpen(false)}>Cancel</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="periods">
          <TabsList>
            <TabsTrigger value="periods">Payroll Periods</TabsTrigger>
            <TabsTrigger value="records">Payroll Records</TabsTrigger>
            <TabsTrigger value="myslips">My Payslips</TabsTrigger>
          </TabsList>

          {/* Payroll Periods */}
          <TabsContent value="periods" className="mt-4 space-y-4">
            {!periods || periods.length === 0 ? (
              <Card className="border-border">
                <CardContent className="text-center py-16 text-muted-foreground">
                  <DollarSign className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No payroll periods yet</p>
                  <p className="text-sm mt-1">Create your first payroll period to get started</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {periods.map((period: any) => (
                  <Card key={period.id} className="border-border hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelectedPeriod(period.id)}>
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <DollarSign className="w-5 h-5 text-primary" />
                        </div>
                        <Badge className={`text-xs ${statusColors[period.status] ?? "bg-gray-100 text-gray-700"}`}>
                          {period.status}
                        </Badge>
                      </div>
                      <h3 className="font-semibold text-foreground">{period.name}</h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(period.startDate!).toLocaleDateString()} – {new Date(period.endDate!).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-muted-foreground">Payment: {period.paymentDate ? new Date(period.paymentDate).toLocaleDateString() : 'TBD'}</p>
                      <div className="flex gap-2 mt-3">
                        {(period.status === "draft" || period.status === "processing") && (
                          <Button
                            size="sm"
                            className="flex-1 h-8"
                            onClick={(e) => { e.stopPropagation(); processPayroll.mutate({ periodId: period.id }); }}
                            disabled={processPayroll.isPending}
                          >
                            <Calculator className="w-3.5 h-3.5 mr-1" />
                            {processPayroll.isPending ? "Processing..." : "Process"}
                          </Button>
                        )}
                        {period.status === "processing" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-8"
                            onClick={(e) => { e.stopPropagation(); sendPayslips.mutate({ periodId: period.id }); }}
                            disabled={sendPayslips.isPending}
                            title={emailStatus?.configured ? "Send payslips to all employees via email" : "Configure SMTP credentials to enable email"}
                          >
                            <Mail className="w-3.5 h-3.5 mr-1" />
                            {sendPayslips.isPending ? "Sending..." : "Email Payslips"}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Payroll Records */}
          <TabsContent value="records" className="mt-4 space-y-4">
            <div className="flex items-center gap-3">
              <Select value={selectedPeriod?.toString() ?? ""} onValueChange={(v) => setSelectedPeriod(parseInt(v))}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select payroll period" />
                </SelectTrigger>
                <SelectContent>
                  {periods?.map((p: any) => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {selectedPeriod && records && (
              <>
                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: "Total Gross", value: `KES ${totalGross.toLocaleString()}`, icon: DollarSign, color: "text-blue-600", bg: "bg-blue-50" },
                    { label: "Total Deductions", value: `KES ${totalDeductions.toLocaleString()}`, icon: Calculator, color: "text-red-600", bg: "bg-red-50" },
                    { label: "Total Net Pay", value: `KES ${totalNet.toLocaleString()}`, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
                  ].map(stat => (
                    <Card key={stat.label} className="border-border">
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs text-muted-foreground">{stat.label}</p>
                            <p className="text-xl font-bold text-foreground mt-1">{stat.value}</p>
                          </div>
                          <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                            <stat.icon className={`w-5 h-5 ${stat.color}`} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Card className="border-border">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-semibold">Payroll Records — {currentPeriod?.name}</CardTitle>
                      <Badge className={`text-xs ${statusColors[currentPeriod?.status ?? "draft"] ?? ""}`}>{currentPeriod?.status}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {records.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                        <p>No payroll records. Process payroll to generate records.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border bg-muted/30">
                              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Employee</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Basic</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Allowances</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Deductions</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Gross</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Net Pay</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {records.map((rec) => (
                              <tr key={rec.id} className="border-b border-border/50 hover:bg-muted/20">
                                <td className="px-4 py-3 font-medium text-foreground">Employee #{rec.employeeId}</td>
                                <td className="px-4 py-3 text-right text-muted-foreground">KES {parseFloat(rec.basicSalary?.toString() ?? "0").toLocaleString()}</td>
                                <td className="px-4 py-3 text-right text-emerald-600 hidden md:table-cell">+KES {(parseFloat(rec.houseAllowance?.toString() ?? "0") + parseFloat(rec.transportAllowance?.toString() ?? "0") + parseFloat(rec.medicalAllowance?.toString() ?? "0") + parseFloat(rec.otherAllowances?.toString() ?? "0")).toLocaleString()}</td>
                                <td className="px-4 py-3 text-right text-red-600 hidden md:table-cell">-KES {parseFloat(rec.totalDeductions?.toString() ?? "0").toLocaleString()}</td>
                                <td className="px-4 py-3 text-right text-foreground">KES {parseFloat(rec.grossSalary?.toString() ?? "0").toLocaleString()}</td>
                                <td className="px-4 py-3 text-right font-bold text-foreground">KES {parseFloat(rec.netSalary?.toString() ?? "0").toLocaleString()}</td>
                                <td className="px-4 py-3">
                                  <Badge className={rec.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-800 text-xs" : "bg-amber-100 text-amber-800 text-xs"}>
                                    {rec.paymentStatus}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-border bg-muted/30">
                              <td className="px-4 py-3 font-semibold text-foreground">TOTALS</td>
                              <td className="px-4 py-3 text-right font-semibold text-foreground"></td>
                              <td className="px-4 py-3 text-right font-semibold text-emerald-600 hidden md:table-cell">+KES {records.reduce((s, r) => s + parseFloat(r.houseAllowance?.toString() ?? "0") + parseFloat(r.transportAllowance?.toString() ?? "0") + parseFloat(r.medicalAllowance?.toString() ?? "0") + parseFloat(r.otherAllowances?.toString() ?? "0"), 0).toLocaleString()}</td>
                              <td className="px-4 py-3 text-right font-semibold text-red-600 hidden md:table-cell">-KES {totalDeductions.toLocaleString()}</td>
                              <td className="px-4 py-3 text-right font-bold text-foreground">KES {totalGross.toLocaleString()}</td>
                              <td className="px-4 py-3 text-right font-bold text-primary">KES {totalNet.toLocaleString()}</td>
                              <td className="px-4 py-3"></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* My Payslips */}
          <TabsContent value="myslips" className="mt-4">
            <Card className="border-border">
              <CardContent className="p-0">
                {!myPayslips || myPayslips.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p>No payslips available yet</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Period</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Basic</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Allowances</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Deductions</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Net Pay</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myPayslips.map((slip) => (
                          <tr key={slip.id} className="border-b border-border/50 hover:bg-muted/20">
                            <td className="px-4 py-3 text-foreground">Period #{slip.payrollPeriodId}</td>
                            <td className="px-4 py-3 text-right text-muted-foreground">KES {parseFloat(slip.basicSalary?.toString() ?? "0").toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-emerald-600 hidden md:table-cell">+KES {(parseFloat(slip.houseAllowance?.toString() ?? "0") + parseFloat(slip.transportAllowance?.toString() ?? "0") + parseFloat(slip.medicalAllowance?.toString() ?? "0") + parseFloat(slip.otherAllowances?.toString() ?? "0")).toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-red-600 hidden md:table-cell">-KES {parseFloat(slip.totalDeductions?.toString() ?? "0").toLocaleString()}</td>
                            <td className="px-4 py-3 text-right font-bold text-foreground">KES {parseFloat(slip.netSalary?.toString() ?? "0").toLocaleString()}</td>
                            <td className="px-4 py-3">
                              <Badge className={slip.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-800 text-xs" : "bg-amber-100 text-amber-800 text-xs"}>
                                {slip.paymentStatus}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </HRMSLayout>
  );
}
