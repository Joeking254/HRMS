import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Link } from "wouter";
import {
  Users, Building2, Clock, Calendar, DollarSign, TrendingUp,
  AlertCircle, CheckCircle, ArrowRight, UserCheck, FileText
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = ["#1e3a5f", "#c9a227", "#2d6a4f", "#e07b39", "#6b3fa0"];

export default function Dashboard() {
  const { user } = useAuth();
  const { data: analytics } = trpc.analytics.hrSummary.useQuery();
  const { data: leaveApps } = trpc.leave.allApplications.useQuery({ status: "pending" });
  const { data: announcements } = trpc.announcements.list.useQuery();
  const { data: myAttendance } = trpc.attendance.todayStatus.useQuery();
  const { data: myLeaves } = trpc.leave.myApplications.useQuery();
  const { data: myPayslips } = trpc.payroll.myPayslips.useQuery();

  const role = user?.role ?? "employee";
  const isAdminOrHR = ["admin", "hr_admin"].includes(role);
  const isFinance = ["admin", "hr_admin", "finance"].includes(role);
  const isManager = ["admin", "hr_admin", "dept_manager"].includes(role);

  const statsCards = isAdminOrHR ? [
    { label: "Active Employees", value: analytics?.activeEmployees ?? 0, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Departments", value: analytics?.departments ?? 0, icon: Building2, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Pending Leaves", value: analytics?.pendingLeaves ?? 0, icon: Calendar, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Present Today", value: analytics?.presentToday ?? 0, icon: UserCheck, color: "text-emerald-600", bg: "bg-emerald-50" },
  ] : [
    { label: "Today's Status", value: myAttendance ? (myAttendance.clockOut ? "Complete" : myAttendance.clockIn ? "Clocked In" : "Not Clocked") : "No Record", icon: Clock, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Pending Leaves", value: myLeaves?.filter(l => l.status === "pending").length ?? 0, icon: Calendar, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Payslips", value: myPayslips?.length ?? 0, icon: FileText, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Approved Leaves", value: myLeaves?.filter(l => l.status === "approved").length ?? 0, icon: CheckCircle, color: "text-purple-600", bg: "bg-purple-50" },
  ];

  return (
    <HRMSLayout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-primary to-primary/80 rounded-xl p-6 text-primary-foreground">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">Welcome back, {user?.name?.split(" ")[0] ?? "User"}</h2>
              <p className="text-primary-foreground/70 text-sm mt-1">
                {new Date().toLocaleDateString("en-KE", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </p>
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-primary-foreground/70 text-xs">County Government of Nyeri</p>
              <p className="text-primary-foreground font-semibold text-sm">HRMS Portal</p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statsCards.map((stat) => (
            <Card key={stat.label} className="border-border">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Actions */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-foreground">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {!isAdminOrHR && (
                <>
                  <Link href="/attendance">
                    <a className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                        <Clock className="w-4 h-4 text-blue-600" />
                      </div>
                      <span className="text-sm font-medium text-foreground flex-1">Clock In / Out</span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                    </a>
                  </Link>
                  <Link href="/leave">
                    <a className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                        <Calendar className="w-4 h-4 text-amber-600" />
                      </div>
                      <span className="text-sm font-medium text-foreground flex-1">Apply for Leave</span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                    </a>
                  </Link>
                  <Link href="/receipts">
                    <a className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                        <FileText className="w-4 h-4 text-emerald-600" />
                      </div>
                      <span className="text-sm font-medium text-foreground flex-1">View Payslips</span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                    </a>
                  </Link>
                </>
              )}
              {isAdminOrHR && (
                <>
                  <Link href="/employees">
                    <a className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                        <Users className="w-4 h-4 text-blue-600" />
                      </div>
                      <span className="text-sm font-medium text-foreground flex-1">Manage Employees</span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                    </a>
                  </Link>
                  <Link href="/payroll">
                    <a className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                        <DollarSign className="w-4 h-4 text-emerald-600" />
                      </div>
                      <span className="text-sm font-medium text-foreground flex-1">Process Payroll</span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                    </a>
                  </Link>
                  <Link href="/leave">
                    <a className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                        <Calendar className="w-4 h-4 text-amber-600" />
                      </div>
                      <span className="text-sm font-medium text-foreground flex-1">Review Leave Requests</span>
                      {(analytics?.pendingLeaves ?? 0) > 0 && (
                        <Badge variant="secondary" className="bg-amber-100 text-amber-800 text-xs">{analytics?.pendingLeaves}</Badge>
                      )}
                    </a>
                  </Link>
                </>
              )}
            </CardContent>
          </Card>

          {/* Pending Leave Requests (Manager/Admin) */}
          {isManager && (
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold text-foreground">Pending Leave Requests</CardTitle>
                  <Link href="/leave"><a className="text-xs text-primary hover:underline">View all</a></Link>
                </div>
              </CardHeader>
              <CardContent>
                {!leaveApps || leaveApps.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground">
                    <CheckCircle className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
                    <p className="text-sm">No pending requests</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {leaveApps.slice(0, 4).map((app) => (
                      <div key={app.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                        <div>
                          <p className="text-xs font-medium text-foreground">Employee #{app.employeeId}</p>
                          <p className="text-xs text-muted-foreground">{app.daysRequested} days · {new Date(app.startDate).toLocaleDateString()}</p>
                        </div>
                        <Badge className="bg-amber-100 text-amber-800 text-xs">Pending</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Announcements */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-foreground">Announcements</CardTitle>
            </CardHeader>
            <CardContent>
              {!announcements || announcements.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No announcements</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((ann) => (
                    <div key={ann.id} className="p-3 rounded-lg border border-border">
                      <p className="text-xs font-semibold text-foreground">{ann.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{ann.content}</p>
                      <p className="text-xs text-muted-foreground/60 mt-1">{new Date(ann.createdAt).toLocaleDateString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Payslips for Employee */}
        {!isAdminOrHR && myPayslips && myPayslips.length > 0 && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-foreground">Recent Payslips</CardTitle>
                <Link href="/receipts"><a className="text-xs text-primary hover:underline">View all</a></Link>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 text-xs font-medium text-muted-foreground">Period</th>
                      <th className="text-right py-2 text-xs font-medium text-muted-foreground">Gross</th>
                      <th className="text-right py-2 text-xs font-medium text-muted-foreground">Net Pay</th>
                      <th className="text-right py-2 text-xs font-medium text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myPayslips.slice(0, 3).map((slip) => (
                      <tr key={slip.id} className="border-b border-border/50">
                        <td className="py-2 text-foreground">Period #{slip.payrollPeriodId}</td>
                        <td className="py-2 text-right text-foreground">KES {parseFloat(slip.grossSalary?.toString() ?? "0").toLocaleString()}</td>
                        <td className="py-2 text-right font-semibold text-foreground">KES {parseFloat(slip.netSalary?.toString() ?? "0").toLocaleString()}</td>
                        <td className="py-2 text-right">
                          <Badge className={slip.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                            {slip.paymentStatus}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </HRMSLayout>
  );
}
