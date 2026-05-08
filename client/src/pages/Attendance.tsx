import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Clock, CheckCircle, LogIn, LogOut, Calendar, Users, TrendingUp } from "lucide-react";

const statusColors: Record<string, string> = {
  present: "bg-emerald-100 text-emerald-800",
  absent: "bg-red-100 text-red-800",
  late: "bg-amber-100 text-amber-800",
  half_day: "bg-blue-100 text-blue-800",
  on_leave: "bg-purple-100 text-purple-800",
  holiday: "bg-gray-100 text-gray-700",
};

export default function Attendance() {
  const { user } = useAuth();
  const role = user?.role ?? "employee";
  const isAdmin = ["admin", "hr_admin", "dept_manager"].includes(role);
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split("T")[0]);
  const [monthFilter, setMonthFilter] = useState(new Date().getMonth() + 1);
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear());

  const { data: todayStatus, refetch: refetchToday } = trpc.attendance.todayStatus.useQuery();
  const todayStr = new Date().toISOString().split("T")[0];
  const { data: allToday } = trpc.attendance.employeeLogs.useQuery({ employeeId: 0, startDate: dateFilter, endDate: dateFilter }, { enabled: false }); // placeholder
  const { data: myLogs } = trpc.attendance.myLogs.useQuery({ startDate: `${yearFilter}-${String(monthFilter).padStart(2,'0')}-01`, endDate: `${yearFilter}-${String(monthFilter).padStart(2,'0')}-31` });
  // monthlySummary not yet in router

  const clockIn = trpc.attendance.clockIn.useMutation({
    onSuccess: () => { toast.success("Clocked in successfully!"); refetchToday(); },
    onError: (e) => toast.error(e.message),
  });

  const clockOut = trpc.attendance.clockOut.useMutation({
    onSuccess: () => { toast.success("Clocked out successfully!"); refetchToday(); },
    onError: (e) => toast.error(e.message),
  });

  const now = new Date();
  const isClocked = !!todayStatus?.clockIn;
  const isDone = !!todayStatus?.clockOut;

  return (
    <HRMSLayout title="Attendance">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Attendance Management</h2>
          <p className="text-muted-foreground text-sm">Track and manage employee attendance</p>
        </div>

        {/* Clock In/Out Card (for employees) */}
        {!isAdmin && (
          <Card className="border-border bg-gradient-to-br from-primary/5 to-primary/10">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="text-center">
                  <div className="text-4xl font-bold text-foreground tabular-nums">
                    {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                  <p className="text-muted-foreground text-sm mt-1">
                    {now.toLocaleDateString("en-KE", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                  </p>
                </div>
                <div className="flex-1 space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-card rounded-lg p-3 border border-border">
                      <p className="text-muted-foreground text-xs">Clock In</p>
                      <p className="font-semibold text-foreground mt-1">
                        {todayStatus?.clockIn ? new Date(todayStatus.clockIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                      </p>
                    </div>
                    <div className="bg-card rounded-lg p-3 border border-border">
                      <p className="text-muted-foreground text-xs">Clock Out</p>
                      <p className="font-semibold text-foreground mt-1">
                        {todayStatus?.clockOut ? new Date(todayStatus.clockOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      className="flex-1 gap-2"
                      disabled={isClocked || clockIn.isPending}
                      onClick={() => clockIn.mutate()}
                    >
                      <LogIn className="w-4 h-4" />
                      {clockIn.isPending ? "Clocking In..." : "Clock In"}
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 gap-2"
                      disabled={!isClocked || isDone || clockOut.isPending}
                      onClick={() => clockOut.mutate()}
                    >
                      <LogOut className="w-4 h-4" />
                      {clockOut.isPending ? "Clocking Out..." : "Clock Out"}
                    </Button>
                  </div>
                </div>
                <div className="text-center">
                  {isDone ? (
                    <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                      <CheckCircle className="w-8 h-8 text-emerald-600" />
                    </div>
                  ) : isClocked ? (
                    <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
                      <Clock className="w-8 h-8 text-blue-600 animate-pulse" />
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                      <Clock className="w-8 h-8 text-muted-foreground" />
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">
                    {isDone ? "Day Complete" : isClocked ? "Working..." : "Not Started"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Admin: Today's Attendance Overview */}
        {isAdmin && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Present Today", value: allToday?.filter((a: any) => a.status === "present" || a.status === "late").length ?? 0, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
                { label: "Absent Today", value: allToday?.filter((a: any) => a.status === "absent").length ?? 0, icon: Users, color: "text-red-600", bg: "bg-red-50" },
                { label: "Late Arrivals", value: allToday?.filter((a: any) => a.status === "late").length ?? 0, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
                { label: "On Leave", value: allToday?.filter((a: any) => a.status === "on_leave").length ?? 0, icon: Calendar, color: "text-blue-600", bg: "bg-blue-50" },
              ].map((stat) => (
                <Card key={stat.label} className="border-border">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">{stat.label}</p>
                        <p className="text-2xl font-bold text-foreground mt-1">{stat.value}</p>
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
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <CardTitle className="text-sm font-semibold">Daily Attendance Log</CardTitle>
                  <Input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="w-40" />
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {!allToday || allToday.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Clock className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p>No attendance records for this date</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Employee</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Clock In</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Clock Out</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Hours</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allToday.map((a) => (
                          <tr key={a.id} className="border-b border-border/50 hover:bg-muted/20">
                            <td className="px-4 py-3 font-medium text-foreground">Employee #{a.employeeId}</td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {a.clockIn ? new Date(a.clockIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {a.clockOut ? new Date(a.clockOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                            </td>
                            <td className="px-4 py-3 text-foreground">
                              {a.hoursWorked ? `${parseFloat(a.hoursWorked.toString()).toFixed(1)}h` : "—"}
                            </td>
                            <td className="px-4 py-3">
                              <Badge className={`text-xs ${statusColors[a.status] ?? "bg-gray-100 text-gray-700"}`}>
                                {a.status.replace("_", " ")}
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
          </>
        )}

        {/* My Monthly Attendance */}
        <Card className="border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <CardTitle className="text-sm font-semibold">
                {isAdmin ? "Monthly Summary" : "My Attendance History"}
              </CardTitle>
              <div className="flex gap-2">
                <Select value={monthFilter.toString()} onValueChange={(v) => setMonthFilter(parseInt(v))}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => (
                      <SelectItem key={i+1} value={(i+1).toString()}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={yearFilter.toString()} onValueChange={(v) => setYearFilter(parseInt(v))}>
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {!myLogs || myLogs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p>No attendance records for this period</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Date</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Clock In</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Clock Out</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Hours</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">OT Hours</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myLogs.map((a) => (
                      <tr key={a.id} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="px-4 py-3 text-foreground">{new Date(a.attendanceDate).toLocaleDateString("en-KE", { weekday: "short", month: "short", day: "numeric" })}</td>
                        <td className="px-4 py-3 text-muted-foreground">{a.clockIn ? new Date(a.clockIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{a.clockOut ? new Date(a.clockOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                        <td className="px-4 py-3 text-foreground">{a.hoursWorked ? `${parseFloat(a.hoursWorked.toString()).toFixed(1)}h` : "—"}</td>
                        <td className="px-4 py-3 text-foreground">{(a as any).overtimeHours ? `${parseFloat((a as any).overtimeHours.toString()).toFixed(1)}h` : "—"}</td>
                        <td className="px-4 py-3">
                          <Badge className={`text-xs ${statusColors[a.status] ?? "bg-gray-100 text-gray-700"}`}>
                            {a.status.replace("_", " ")}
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
      </div>
    </HRMSLayout>
  );
}
