import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { trpc } from "@/lib/trpc";
import { Link, useParams } from "wouter";
import { ArrowLeft, Mail, Phone, MapPin, Calendar, DollarSign, Building2, User, Clock } from "lucide-react";

const statusColors: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  on_leave: "bg-blue-100 text-blue-800",
  suspended: "bg-amber-100 text-amber-800",
  terminated: "bg-red-100 text-red-800",
  retired: "bg-gray-100 text-gray-700",
};

const changeTypeColors: Record<string, string> = {
  hire: "bg-emerald-100 text-emerald-800",
  promotion: "bg-blue-100 text-blue-800",
  transfer: "bg-purple-100 text-purple-800",
  demotion: "bg-red-100 text-red-800",
  salary_change: "bg-amber-100 text-amber-800",
  termination: "bg-red-100 text-red-800",
};

export default function EmployeeDetail() {
  const params = useParams<{ id: string }>();
  const empId = parseInt(params.id ?? "0");

  const { data: emp } = trpc.employees.get.useQuery({ id: empId });
  const { data: history } = trpc.employees.history.useQuery({ employeeId: empId });
  const { data: attendance } = trpc.attendance.employeeLogs.useQuery({ employeeId: empId });
  const { data: leaves } = trpc.leave.allApplications.useQuery({});
  const { data: reviews } = trpc.performance.list.useQuery({ employeeId: empId });

  if (!emp) {
    return (
      <HRMSLayout title="Employee Detail">
        <div className="flex items-center justify-center h-64 text-muted-foreground">Loading employee data...</div>
      </HRMSLayout>
    );
  }

  const empLeaves = leaves?.filter(l => l.employeeId === empId) ?? [];

  return (
    <HRMSLayout title={`${emp.firstName} ${emp.lastName}`}>
      <div className="space-y-6">
        {/* Back Button */}
        <Link href="/employees">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="w-4 h-4" />Back to Employees
          </Button>
        </Link>

        {/* Profile Header */}
        <Card className="border-border">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <Avatar className="w-20 h-20">
                <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                  {emp.firstName[0]}{emp.lastName[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-start gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground">{emp.firstName} {emp.middleName ?? ""} {emp.lastName}</h2>
                    <p className="text-muted-foreground">{emp.employeeNumber}</p>
                  </div>
                  <Badge className={statusColors[emp.employmentStatus] ?? "bg-gray-100 text-gray-700"}>
                    {emp.employmentStatus.replace("_", " ")}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="w-4 h-4" />{emp.email}
                  </div>
                  {emp.phone && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Phone className="w-4 h-4" />{emp.phone}</div>}
                  {emp.county && <div className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="w-4 h-4" />{emp.county}</div>}
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />Hired {new Date(emp.hireDate).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">KES {parseFloat(emp.basicSalary?.toString() ?? "0").toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Basic Salary / month</p>
                <p className="text-xs text-muted-foreground capitalize mt-1">{emp.employmentType}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList className="grid grid-cols-4 w-full max-w-lg">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="leave">Leave</TabsTrigger>
          </TabsList>

          {/* Personal Details */}
          <TabsContent value="details" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border-border">
                <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold flex items-center gap-2"><User className="w-4 h-4" />Personal Information</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: "Full Name", value: `${emp.firstName} ${emp.middleName ?? ""} ${emp.lastName}`.trim() },
                    { label: "National ID", value: emp.nationalId ?? "—" },
                    { label: "Date of Birth", value: emp.dateOfBirth ? new Date(emp.dateOfBirth).toLocaleDateString() : "—" },
                    { label: "Gender", value: emp.gender ? emp.gender.charAt(0).toUpperCase() + emp.gender.slice(1) : "—" },
                    { label: "Marital Status", value: emp.maritalStatus ? emp.maritalStatus.charAt(0).toUpperCase() + emp.maritalStatus.slice(1) : "—" },
                    { label: "Nationality", value: emp.nationality ?? "Kenyan" },
                    { label: "Address", value: emp.address ?? "—" },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="text-foreground font-medium">{item.value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border">
                <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold flex items-center gap-2"><Building2 className="w-4 h-4" />Employment Details</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: "Employee Number", value: emp.employeeNumber },
                    { label: "Department", value: emp.departmentId ? `Dept #${emp.departmentId}` : "—" },
                    { label: "Position", value: emp.positionId ? `Position #${emp.positionId}` : "—" },
                    { label: "Employment Type", value: emp.employmentType },
                    { label: "Hire Date", value: new Date(emp.hireDate).toLocaleDateString() },
                    { label: "KRA PIN", value: emp.kraPin ?? "—" },
                    { label: "NHIF Number", value: emp.nhifNumber ?? "—" },
                    { label: "NSSF Number", value: emp.nssfNumber ?? "—" },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="text-foreground font-medium capitalize">{item.value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border">
                <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold flex items-center gap-2"><DollarSign className="w-4 h-4" />Banking Details</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: "Bank Name", value: emp.bankName ?? "—" },
                    { label: "Account Number", value: emp.bankAccountNumber ?? "—" },
                    { label: "Branch", value: emp.bankBranch ?? "—" },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="text-foreground font-medium">{item.value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border">
                <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Emergency Contact</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: "Name", value: emp.emergencyContactName ?? "—" },
                    { label: "Phone", value: emp.emergencyContactPhone ?? "—" },
                    { label: "Relationship", value: emp.emergencyContactRelation ?? "—" },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="text-foreground font-medium">{item.value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Employment History */}
          <TabsContent value="history" className="mt-4">
            <Card className="border-border">
              <CardHeader><CardTitle className="text-sm font-semibold">Employment History</CardTitle></CardHeader>
              <CardContent>
                {!history || history.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No history records</p>
                ) : (
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
                    <div className="space-y-4">
                      {history.map((h) => (
                        <div key={h.id} className="relative pl-10">
                          <div className="absolute left-2.5 top-1.5 w-3 h-3 rounded-full bg-primary border-2 border-background" />
                          <div className="bg-muted/30 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1">
                              <Badge className={`text-xs ${changeTypeColors[h.changeType] ?? "bg-gray-100 text-gray-700"}`}>
                                {h.changeType.replace("_", " ")}
                              </Badge>
                              <span className="text-xs text-muted-foreground">{new Date(h.changeDate).toLocaleDateString()}</span>
                            </div>
                            {h.salary && <p className="text-sm text-foreground">Salary: KES {parseFloat(h.salary.toString()).toLocaleString()}</p>}
                            {h.reason && <p className="text-xs text-muted-foreground mt-1">{h.reason}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Attendance */}
          <TabsContent value="attendance" className="mt-4">
            <Card className="border-border">
              <CardHeader><CardTitle className="text-sm font-semibold">Recent Attendance</CardTitle></CardHeader>
              <CardContent>
                {!attendance || attendance.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No attendance records</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 text-xs font-medium text-muted-foreground">Date</th>
                          <th className="text-left py-2 text-xs font-medium text-muted-foreground">Clock In</th>
                          <th className="text-left py-2 text-xs font-medium text-muted-foreground">Clock Out</th>
                          <th className="text-left py-2 text-xs font-medium text-muted-foreground">Hours</th>
                          <th className="text-left py-2 text-xs font-medium text-muted-foreground">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendance.slice(0, 20).map((a) => (
                          <tr key={a.id} className="border-b border-border/50">
                            <td className="py-2">{new Date(a.attendanceDate).toLocaleDateString()}</td>
                            <td className="py-2">{a.clockIn ? new Date(a.clockIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                            <td className="py-2">{a.clockOut ? new Date(a.clockOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                            <td className="py-2">{a.hoursWorked ? `${parseFloat(a.hoursWorked.toString()).toFixed(1)}h` : "—"}</td>
                            <td className="py-2"><Badge className="text-xs capitalize">{a.status.replace("_", " ")}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Leave */}
          <TabsContent value="leave" className="mt-4">
            <Card className="border-border">
              <CardHeader><CardTitle className="text-sm font-semibold">Leave Applications</CardTitle></CardHeader>
              <CardContent>
                {empLeaves.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No leave applications</p>
                ) : (
                  <div className="space-y-3">
                    {empLeaves.map((l) => (
                      <div key={l.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                        <div>
                          <p className="text-sm font-medium text-foreground">Leave Type #{l.leaveTypeId}</p>
                          <p className="text-xs text-muted-foreground">{new Date(l.startDate).toLocaleDateString()} — {new Date(l.endDate).toLocaleDateString()} · {l.daysRequested} days</p>
                          {l.reason && <p className="text-xs text-muted-foreground mt-1">{l.reason}</p>}
                        </div>
                        <Badge className={l.status === "approved" ? "bg-emerald-100 text-emerald-800" : l.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}>
                          {l.status}
                        </Badge>
                      </div>
                    ))}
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
