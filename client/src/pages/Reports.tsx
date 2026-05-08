import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from "recharts";
import { BarChart2, Users, DollarSign, Calendar, TrendingUp, Download } from "lucide-react";

const COLORS = ["#1a1a2e", "#b8860b", "#22c55e", "#3b82f6", "#ef4444", "#8b5cf6"];

export default function Reports() {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);

  const { data: employees } = trpc.employees.list.useQuery({});
  const { data: departments } = trpc.departments.list.useQuery();
  const { data: periods } = trpc.payroll.periods.useQuery();
  const { data: payments } = trpc.payments.list.useQuery({});
  const { data: leaveApps } = trpc.leave.allApplications.useQuery({});

  // Department distribution
  const deptData = departments?.map((dept: any) => ({
    name: dept.name.length > 12 ? dept.name.substring(0, 12) + "..." : dept.name,
    employees: employees?.filter((e: any) => e.departmentId === dept.id).length ?? 0,
  })).filter((d: any) => d.employees > 0) ?? [];

  // Employment type distribution
  const empTypeData = [
    { name: "Permanent", value: employees?.filter((e: any) => e.employmentType === "permanent").length ?? 0 },
    { name: "Contract", value: employees?.filter((e: any) => e.employmentType === "contract").length ?? 0 },
    { name: "Casual", value: employees?.filter((e: any) => e.employmentType === "casual").length ?? 0 },
    { name: "Intern", value: employees?.filter((e: any) => e.employmentType === "intern").length ?? 0 },
  ].filter(d => d.value > 0);

  // Payroll trend (last 6 periods)
  const payrollTrend = periods?.slice(-6).map((p: any) => ({
    name: p.name.length > 10 ? p.name.substring(0, 10) + "..." : p.name,
    gross: parseFloat(p.totalGross ?? "0"),
    net: parseFloat(p.totalNet ?? "0"),
    deductions: parseFloat(p.totalDeductions ?? "0"),
  })) ?? [];

  // Leave status distribution
  const leaveData = [
    { name: "Approved", value: leaveApps?.filter((l: any) => l.status === "approved").length ?? 0 },
    { name: "Pending", value: leaveApps?.filter((l: any) => l.status === "pending").length ?? 0 },
    { name: "Rejected", value: leaveApps?.filter((l: any) => l.status === "rejected").length ?? 0 },
  ].filter(d => d.value > 0);

  // Payment method distribution
  const payMethodData = [
    { name: "Bank Transfer", value: payments?.filter((p: any) => p.paymentMethod === "bank_transfer").length ?? 0 },
    { name: "Cash", value: payments?.filter((p: any) => p.paymentMethod === "cash").length ?? 0 },
    { name: "Cheque", value: payments?.filter((p: any) => p.paymentMethod === "cheque").length ?? 0 },
    { name: "Mobile Money", value: payments?.filter((p: any) => p.paymentMethod === "mobile_money").length ?? 0 },
  ].filter(d => d.value > 0);

  const totalPayroll = payments?.reduce((sum: number, p: any) => sum + parseFloat(p.amount ?? "0"), 0) ?? 0;
  const activeEmployees = employees?.filter((e: any) => e.status === "active").length ?? 0;

  const handleExport = (reportType: string) => {
    const data = reportType === "employees" ? employees : reportType === "payroll" ? periods : payments;
    if (!data) return;
    const csv = [
      Object.keys(data[0] ?? {}).join(","),
      ...data.map((row: any) => Object.values(row).map(v => `"${v ?? ""}"`).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportType}-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <HRMSLayout title="Reports">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Reports & Analytics</h2>
            <p className="text-muted-foreground text-sm">Comprehensive HR metrics and insights</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => handleExport("employees")}>
              <Download className="w-3.5 h-3.5 mr-1" />Employees CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport("payroll")}>
              <Download className="w-3.5 h-3.5 mr-1" />Payroll CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport("payments")}>
              <Download className="w-3.5 h-3.5 mr-1" />Payments CSV
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Employees", value: employees?.length ?? 0, sub: `${activeEmployees} active`, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Total Payroll Paid", value: `KES ${(totalPayroll / 1000).toFixed(0)}K`, sub: `${payments?.length ?? 0} transactions`, icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Departments", value: departments?.length ?? 0, sub: "Active departments", icon: BarChart2, color: "text-purple-600", bg: "bg-purple-50" },
            { label: "Leave Applications", value: leaveApps?.length ?? 0, sub: `${leaveApps?.filter((l: any) => l.status === "pending").length ?? 0} pending`, icon: Calendar, color: "text-amber-600", bg: "bg-amber-50" },
          ].map(stat => (
            <Card key={stat.label} className="border-border">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="text-2xl font-bold text-foreground mt-1">{stat.value}</p>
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

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Department Distribution */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Employees by Department</CardTitle>
            </CardHeader>
            <CardContent>
              {deptData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data available</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={deptData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                    <Bar dataKey="employees" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Employment Type */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Employment Type Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {empTypeData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data available</div>
              ) : (
                <div className="flex items-center gap-4">
                  <ResponsiveContainer width="60%" height={200}>
                    <PieChart>
                      <Pie data={empTypeData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                        {empTypeData.map((_, index) => (
                          <Cell key={index} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2">
                    {empTypeData.map((item, index) => (
                      <div key={item.name} className="flex items-center gap-2 text-xs">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: COLORS[index % COLORS.length] }} />
                        <span className="text-muted-foreground flex-1">{item.name}</span>
                        <span className="font-semibold text-foreground">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Payroll Trend */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Payroll Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {payrollTrend.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No payroll data yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={payrollTrend} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} formatter={(v: any) => [`KES ${v.toLocaleString()}`, ""]} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Line type="monotone" dataKey="gross" stroke="#1a1a2e" strokeWidth={2} dot={{ r: 3 }} name="Gross" />
                    <Line type="monotone" dataKey="net" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} name="Net Pay" />
                    <Line type="monotone" dataKey="deductions" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} name="Deductions" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Leave & Payment Method */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Leave Status & Payment Methods</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-3 font-medium">Leave Applications</p>
                  {leaveData.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No leave data</p>
                  ) : (
                    <div className="space-y-2">
                      {leaveData.map((item, index) => (
                        <div key={item.name} className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ background: COLORS[index] }} />
                          <span className="text-xs text-muted-foreground flex-1">{item.name}</span>
                          <span className="text-xs font-semibold text-foreground">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-3 font-medium">Payment Methods</p>
                  {payMethodData.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No payment data</p>
                  ) : (
                    <div className="space-y-2">
                      {payMethodData.map((item, index) => (
                        <div key={item.name} className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ background: COLORS[index + 3] }} />
                          <span className="text-xs text-muted-foreground flex-1">{item.name}</span>
                          <span className="text-xs font-semibold text-foreground">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </HRMSLayout>
  );
}
