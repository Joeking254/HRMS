import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Settings as SettingsIcon, Building2, Shield, Bell, Database, Plus, Trash2, Mail, CheckCircle, AlertCircle, KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function Settings() {
  const { user } = useAuth();
  const role = user?.role ?? "employee";
  const isAdmin = ["admin", "hr_admin"].includes(role);
  const [leaveTypeOpen, setLeaveTypeOpen] = useState(false);
  const [credEmail, setCredEmail] = useState("");
  const [credName, setCredName] = useState("");
  const [credRole, setCredRole] = useState("employee");
  const [credTemporaryPassword, setCredTemporaryPassword] = useState("");
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);
  const [issuedUserEmail, setIssuedUserEmail] = useState<string | null>(null);
  const [issuedPasswordSource, setIssuedPasswordSource] = useState<string | null>(null);
  const [selectedCredentialEmployeeId, setSelectedCredentialEmployeeId] = useState("manual");

  const { data: leaveTypes, refetch: refetchLeaveTypes } = trpc.leave.types.useQuery(undefined, { enabled: isAdmin });
  const { data: departments } = trpc.departments.list.useQuery();
  const { data: positions } = trpc.positions.list.useQuery({});
  const { data: employees } = trpc.employees.list.useQuery({}, { enabled: isAdmin });

  const createLeaveType = trpc.leave.createType.useMutation({
    onSuccess: () => { toast.success("Leave type created"); setLeaveTypeOpen(false); refetchLeaveTypes(); ltForm.reset(); },
    onError: (e: any) => toast.error(e.message),
  });
  const issueCredentials = trpc.users.issueLocalCredentials.useMutation({
    onSuccess: (result: any) => {
      setIssuedPassword(result.temporaryPassword);
      setIssuedUserEmail(result.user?.email ?? credEmail.trim().toLowerCase());
      setIssuedPasswordSource(result.passwordSource ?? null);
      setCredTemporaryPassword("");
      toast.success("Login credentials issued successfully.");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const ltForm = useForm<any>();

  if (!isAdmin) {
    return (
      <HRMSLayout title="Settings">
        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
          <Shield className="w-16 h-16 mb-4 opacity-30" />
          <h3 className="text-lg font-semibold text-foreground">Access Restricted</h3>
          <p className="text-sm mt-1">Settings are only accessible to HR Administrators.</p>
        </div>
      </HRMSLayout>
    );
  }

  return (
    <HRMSLayout title="Settings">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">System Settings</h2>
          <p className="text-muted-foreground text-sm">Configure the HRMS system settings and preferences</p>
        </div>

        <Tabs defaultValue="organization">
          <TabsList className="flex-wrap">
            <TabsTrigger value="organization">Organization</TabsTrigger>
            <TabsTrigger value="access">Access & Credentials</TabsTrigger>
            <TabsTrigger value="leave">Leave Types</TabsTrigger>
            <TabsTrigger value="payroll">Payroll Config</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="email">Email Config</TabsTrigger>
          </TabsList>

          {/* Access & Credentials */}
          <TabsContent value="access" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <KeyRound className="w-4 h-4" />Issue Employee Login Credentials
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  HR/Admin creates or resets employee credentials here. Employee must change this temporary password before first sign in.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>Employee (optional)</Label>
                    <Select
                      value={selectedCredentialEmployeeId}
                      onValueChange={value => {
                        setSelectedCredentialEmployeeId(value);
                        if (value === "manual") return;
                        const selectedEmployee = employees?.find((emp: any) => String(emp.id) === value);
                        if (!selectedEmployee) return;
                        if (selectedEmployee.email) {
                          setCredEmail(String(selectedEmployee.email).trim().toLowerCase());
                        }
                        const fullName = [selectedEmployee.firstName, selectedEmployee.middleName, selectedEmployee.lastName]
                          .filter(Boolean)
                          .join(" ")
                          .trim();
                        if (fullName) {
                          setCredName(fullName);
                        }
                        setCredRole("employee");
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual Entry</SelectItem>
                        {employees?.map((emp: any) => (
                          <SelectItem key={emp.id} value={String(emp.id)}>
                            {emp.employeeNumber} - {emp.firstName} {emp.lastName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Employee Email *</Label>
                    <Input
                      type="email"
                      value={credEmail}
                      onChange={e => setCredEmail(e.target.value)}
                      placeholder="employee@nyericounty.go.ke"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Display Name (optional)</Label>
                    <Input
                      value={credName}
                      onChange={e => setCredName(e.target.value)}
                      placeholder="Employee full name"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Role</Label>
                    <Select value={credRole} onValueChange={setCredRole}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="employee">employee</SelectItem>
                        <SelectItem value="dept_manager">dept_manager</SelectItem>
                        <SelectItem value="finance">finance</SelectItem>
                        <SelectItem value="hr_admin">hr_admin</SelectItem>
                        <SelectItem value="admin">admin</SelectItem>
                        <SelectItem value="user">user</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Temporary Password (optional)</Label>
                    <Input
                      type="text"
                      value={credTemporaryPassword}
                      onChange={e => setCredTemporaryPassword(e.target.value)}
                      placeholder="Defaults to Employee ID if left blank"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  If no temporary password is entered, the employee ID (`employeeNumber`) is used by default.
                </p>
                <Button
                  disabled={
                    (selectedCredentialEmployeeId === "manual" && !credEmail.trim()) ||
                    issueCredentials.isPending
                  }
                  onClick={() =>
                    issueCredentials.mutate({
                      employeeId:
                        selectedCredentialEmployeeId === "manual"
                          ? undefined
                          : Number(selectedCredentialEmployeeId),
                      email: credEmail.trim()
                        ? credEmail.trim().toLowerCase()
                        : undefined,
                      name: credName.trim() || undefined,
                      role: credRole as any,
                      temporaryPassword: credTemporaryPassword.trim() || undefined,
                    })
                  }
                >
                  {issueCredentials.isPending ? "Issuing..." : "Issue Credentials"}
                </Button>

                {issuedPassword ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
                    <p className="text-sm font-semibold text-amber-800">Share these details securely with the employee</p>
                    <p className="text-sm text-amber-800">Email: <span className="font-mono">{issuedUserEmail}</span></p>
                    <p className="text-sm text-amber-800">Temporary Password: <span className="font-mono">{issuedPassword}</span></p>
                    {issuedPasswordSource ? (
                      <p className="text-xs text-amber-700">Password source: <span className="font-mono">{issuedPasswordSource}</span></p>
                    ) : null}
                    <p className="text-xs text-amber-700">This password is shown once here. Employee must change it on first login.</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Organization Settings */}
          <TabsContent value="organization" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Building2 className="w-4 h-4" />Organization Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>Organization Name</Label>
                    <Input defaultValue="County Government of Nyeri" readOnly className="bg-muted/50" />
                  </div>
                  <div className="space-y-1">
                    <Label>County</Label>
                    <Input defaultValue="Nyeri County" readOnly className="bg-muted/50" />
                  </div>
                  <div className="space-y-1">
                    <Label>HR Email</Label>
                    <Input defaultValue="hr@nyericounty.go.ke" />
                  </div>
                  <div className="space-y-1">
                    <Label>Finance Email</Label>
                    <Input defaultValue="finance@nyericounty.go.ke" />
                  </div>
                  <div className="space-y-1">
                    <Label>Phone</Label>
                    <Input defaultValue="+254 61 2030 000" />
                  </div>
                  <div className="space-y-1">
                    <Label>Address</Label>
                    <Input defaultValue="Nyeri Town, Nyeri County, Kenya" />
                  </div>
                </div>
                <Button onClick={() => toast.success("Organization settings saved")}>Save Changes</Button>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Departments ({departments?.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {departments?.map((d: any) => (
                      <div key={d.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50 text-sm">
                        <span className="text-foreground">{d.name}</span>
                        <span className="text-xs text-muted-foreground">{d.code}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card className="border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Positions ({positions?.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {positions?.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50 text-sm">
                        <span className="text-foreground">{p.title}</span>
                        <span className="text-xs text-muted-foreground">{p.grade}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Leave Types */}
          <TabsContent value="leave" className="mt-4 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-foreground">Leave Type Configuration</h3>
              <Dialog open={leaveTypeOpen} onOpenChange={setLeaveTypeOpen}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="w-3.5 h-3.5 mr-1" />Add Leave Type</Button>
                </DialogTrigger>
                <DialogContent className="max-w-sm">
                  <DialogHeader><DialogTitle>Add Leave Type</DialogTitle></DialogHeader>
                  <form onSubmit={ltForm.handleSubmit((data) => createLeaveType.mutate({ ...data, daysAllowed: parseInt(data.daysAllowed), isPaid: data.isPaid === "true" }))} className="space-y-4">
                    <div className="space-y-1">
                      <Label>Name *</Label>
                      <Input {...ltForm.register("name", { required: true })} placeholder="Annual Leave" />
                    </div>
                    <div className="space-y-1">
                      <Label>Code *</Label>
                      <Input {...ltForm.register("code", { required: true })} placeholder="AL" />
                    </div>
                    <div className="space-y-1">
                      <Label>Days Allowed *</Label>
                      <Input {...ltForm.register("daysAllowed", { required: true })} type="number" placeholder="21" />
                    </div>
                    <div className="space-y-1">
                      <Label>Type</Label>
                      <Select onValueChange={(v) => ltForm.setValue("isPaid", v)} defaultValue="true">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="true">Paid</SelectItem>
                          <SelectItem value="false">Unpaid</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex gap-3">
                      <Button type="submit" disabled={createLeaveType.isPending} className="flex-1">
                        {createLeaveType.isPending ? "Creating..." : "Create"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setLeaveTypeOpen(false)}>Cancel</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {leaveTypes?.map((lt: any) => (
                <Card key={lt.id} className="border-border">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-foreground text-sm">{lt.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">Code: {lt.code}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${lt.isPaid ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700"}`}>
                        {lt.isPaid ? "Paid" : "Unpaid"}
                      </span>
                    </div>
                    <p className="text-2xl font-bold text-primary mt-3">{lt.daysAllowed}</p>
                    <p className="text-xs text-muted-foreground">days per year</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Payroll Config */}
          <TabsContent value="payroll" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Statutory Deductions (Kenya)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm font-semibold text-foreground">PAYE (Income Tax)</p>
                    <p className="text-xs text-muted-foreground mt-1">Progressive tax rates per KRA bands</p>
                    <div className="mt-3 space-y-1 text-xs">
                      <div className="flex justify-between"><span className="text-muted-foreground">0 – 24,000</span><span className="text-foreground font-medium">10%</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">24,001 – 32,333</span><span className="text-foreground font-medium">25%</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Above 32,333</span><span className="text-foreground font-medium">30%</span></div>
                    </div>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm font-semibold text-foreground">NHIF Contribution</p>
                    <p className="text-xs text-muted-foreground mt-1">National Hospital Insurance Fund</p>
                    <div className="mt-3 space-y-1 text-xs">
                      <div className="flex justify-between"><span className="text-muted-foreground">Gross &gt; 50,000</span><span className="text-foreground font-medium">KES 1,500</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Gross &gt; 30,000</span><span className="text-foreground font-medium">KES 1,200</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Below 30,000</span><span className="text-foreground font-medium">KES 900</span></div>
                    </div>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm font-semibold text-foreground">NSSF Contribution</p>
                    <p className="text-xs text-muted-foreground mt-1">National Social Security Fund</p>
                    <div className="mt-3 text-xs">
                      <div className="flex justify-between"><span className="text-muted-foreground">Employee Rate</span><span className="text-foreground font-medium">6% (max KES 2,160)</span></div>
                    </div>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm font-semibold text-foreground">Standard Allowances</p>
                    <p className="text-xs text-muted-foreground mt-1">Default allowance percentages</p>
                    <div className="mt-3 space-y-1 text-xs">
                      <div className="flex justify-between"><span className="text-muted-foreground">House Allowance</span><span className="text-foreground font-medium">15% of basic</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Transport</span><span className="text-foreground font-medium">10% of basic</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Medical</span><span className="text-foreground font-medium">5% of basic</span></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Email Configuration */}
          <TabsContent value="email" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Mail className="w-4 h-4" />Email / SMTP Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-amber-800">SMTP credentials required for payslip emails</p>
                      <p className="text-xs text-amber-700 mt-1">To automatically email payslips to employees after each payroll run, add the following environment variables via the <strong>Secrets</strong> panel in the Management UI sidebar.</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-foreground">Required Environment Variables</p>
                  {[
                    { key: "SMTP_HOST", desc: "SMTP server hostname", example: "smtp.gmail.com" },
                    { key: "SMTP_PORT", desc: "SMTP port (587 for TLS, 465 for SSL)", example: "587" },
                    { key: "SMTP_USER", desc: "SMTP username / email address", example: "hr@nyericounty.go.ke" },
                    { key: "SMTP_PASS", desc: "SMTP password or app-specific password", example: "your-app-password" },
                    { key: "SMTP_FROM", desc: "Sender email displayed to employees", example: "hr@nyericounty.go.ke" },
                  ].map(item => (
                    <div key={item.key} className="flex items-start gap-3 p-3 rounded-lg bg-muted/40 border border-border">
                      <code className="text-xs font-mono bg-primary/10 text-primary px-2 py-1 rounded font-semibold whitespace-nowrap">{item.key}</code>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground">{item.desc}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">e.g. <span className="font-mono">{item.example}</span></p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                  <p className="text-xs font-semibold text-blue-800 mb-2">How to set up Gmail (recommended)</p>
                  <ol className="text-xs text-blue-700 space-y-1 list-decimal list-inside">
                    <li>Go to your Google Account &rarr; Security &rarr; 2-Step Verification (enable if needed)</li>
                    <li>Go to Security &rarr; App passwords &rarr; Generate a new app password for "Mail"</li>
                    <li>Set SMTP_HOST to <code className="font-mono bg-blue-100 px-1 rounded">smtp.gmail.com</code> and SMTP_PORT to <code className="font-mono bg-blue-100 px-1 rounded">587</code></li>
                    <li>Set SMTP_USER to your Gmail address and SMTP_PASS to the generated app password</li>
                  </ol>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <p className="text-xs font-semibold text-emerald-800">Once configured</p>
                  </div>
                  <p className="text-xs text-emerald-700">Go to <strong>Payroll &rarr; Payroll Periods</strong> and click the <strong>Email Payslips</strong> button on any processed period to send professional HTML payslips to all employees automatically.</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Notifications */}
          <TabsContent value="notifications" className="mt-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Bell className="w-4 h-4" />Notification Preferences
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { label: "Leave Application Notifications", desc: "Notify managers when leave is applied", defaultOn: true },
                  { label: "Payroll Processing Alerts", desc: "Alert finance team when payroll is processed", defaultOn: true },
                  { label: "Payment Confirmations", desc: "Send receipts to employees on payment", defaultOn: true },
                  { label: "Performance Review Reminders", desc: "Remind managers of pending reviews", defaultOn: false },
                  { label: "Contract Expiry Alerts", desc: "Alert HR when contracts are expiring", defaultOn: true },
                  { label: "Attendance Anomaly Alerts", desc: "Alert when unusual attendance patterns detected", defaultOn: false },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch defaultChecked={item.defaultOn} onCheckedChange={() => toast.success("Notification preference updated")} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </HRMSLayout>
  );
}
