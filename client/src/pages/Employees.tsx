import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Link } from "wouter";
import { toast } from "sonner";
import { Users, Plus, Search, Eye, Edit, UserCheck, UserX, Filter } from "lucide-react";
import { useForm } from "react-hook-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const statusColors: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  on_leave: "bg-blue-100 text-blue-800",
  suspended: "bg-amber-100 text-amber-800",
  terminated: "bg-red-100 text-red-800",
  retired: "bg-gray-100 text-gray-700",
};

export default function Employees() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);

  const { data: employees, refetch } = trpc.employees.list.useQuery({
    search: search || undefined,
    departmentId: deptFilter !== "all" ? parseInt(deptFilter) : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  });
  const { data: departments } = trpc.departments.list.useQuery();

  const createEmployee = trpc.employees.create.useMutation({
    onSuccess: () => { toast.success("Employee created successfully"); setAddOpen(false); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const { register, handleSubmit, reset, setValue, watch } = useForm<any>();

  const onSubmit = (data: any) => {
    createEmployee.mutate({ ...data, basicSalary: data.basicSalary?.toString() ?? "0", departmentId: data.departmentId ? parseInt(data.departmentId) : undefined, positionId: data.positionId ? parseInt(data.positionId) : undefined });
  };

  const role = user?.role ?? "employee";
  const canManage = ["admin", "hr_admin"].includes(role);

  const selectedDeptId = watch("departmentId");
  const { data: positions } = trpc.positions.list.useQuery({ departmentId: selectedDeptId ? parseInt(selectedDeptId) : undefined });

  return (
    <HRMSLayout title="Employee Management">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Employees</h2>
            <p className="text-muted-foreground text-sm">{employees?.length ?? 0} total employees</p>
          </div>
          {canManage && (
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4 mr-2" />Add Employee</Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Employee</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <Label>Employee Number *</Label>
                      <Input {...register("employeeNumber", { required: true })} placeholder="EMP-001" />
                    </div>
                    <div className="space-y-1">
                      <Label>National ID</Label>
                      <Input {...register("nationalId")} placeholder="12345678" />
                    </div>
                    <div className="space-y-1">
                      <Label>First Name *</Label>
                      <Input {...register("firstName", { required: true })} placeholder="John" />
                    </div>
                    <div className="space-y-1">
                      <Label>Last Name *</Label>
                      <Input {...register("lastName", { required: true })} placeholder="Doe" />
                    </div>
                    <div className="space-y-1">
                      <Label>Email *</Label>
                      <Input {...register("email", { required: true })} type="email" placeholder="john@nyeri.go.ke" />
                    </div>
                    <div className="space-y-1">
                      <Label>Phone</Label>
                      <Input {...register("phone")} placeholder="+254 700 000 000" />
                    </div>
                    <div className="space-y-1">
                      <Label>Date of Birth</Label>
                      <Input {...register("dateOfBirth")} type="date" />
                    </div>
                    <div className="space-y-1">
                      <Label>Gender</Label>
                      <Select onValueChange={(v) => setValue("gender", v)}>
                        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Department</Label>
                      <Select onValueChange={(v) => setValue("departmentId", v)}>
                        <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                        <SelectContent>
                          {departments?.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Position</Label>
                      <Select onValueChange={(v) => setValue("positionId", v)}>
                        <SelectTrigger><SelectValue placeholder="Select position" /></SelectTrigger>
                        <SelectContent>
                          {positions?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.title}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Employment Type</Label>
                      <Select onValueChange={(v) => setValue("employmentType", v)} defaultValue="permanent">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="permanent">Permanent</SelectItem>
                          <SelectItem value="contract">Contract</SelectItem>
                          <SelectItem value="casual">Casual</SelectItem>
                          <SelectItem value="intern">Intern</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Hire Date *</Label>
                      <Input {...register("hireDate", { required: true })} type="date" />
                    </div>
                    <div className="space-y-1">
                      <Label>Basic Salary (KES) *</Label>
                      <Input {...register("basicSalary", { required: true })} type="number" placeholder="50000" />
                    </div>
                    <div className="space-y-1">
                      <Label>KRA PIN</Label>
                      <Input {...register("kraPin")} placeholder="A123456789B" />
                    </div>
                    <div className="space-y-1">
                      <Label>NHIF Number</Label>
                      <Input {...register("nhifNumber")} />
                    </div>
                    <div className="space-y-1">
                      <Label>NSSF Number</Label>
                      <Input {...register("nssfNumber")} />
                    </div>
                    <div className="space-y-1">
                      <Label>Bank Name</Label>
                      <Input {...register("bankName")} placeholder="Equity Bank" />
                    </div>
                    <div className="space-y-1">
                      <Label>Bank Account Number</Label>
                      <Input {...register("bankAccountNumber")} />
                    </div>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <Button type="submit" disabled={createEmployee.isPending} className="flex-1">
                      {createEmployee.isPending ? "Creating..." : "Create Employee"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => { setAddOpen(false); reset(); }}>Cancel</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Filters */}
        <Card className="border-border">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="Search by name, email, or employee number..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <Select value={deptFilter} onValueChange={setDeptFilter}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments?.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_leave">On Leave</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="terminated">Terminated</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Employee List */}
        <Card className="border-border">
          <CardContent className="p-0">
            {!employees || employees.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No employees found</p>
                <p className="text-sm mt-1">Add your first employee to get started</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Employee</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Department</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Type</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Salary</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <tr key={emp.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar className="w-8 h-8">
                              <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                                {emp.firstName[0]}{emp.lastName[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium text-foreground text-sm">{emp.firstName} {emp.lastName}</p>
                              <p className="text-xs text-muted-foreground">{emp.employeeNumber} · {emp.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <span className="text-sm text-muted-foreground">Dept #{emp.departmentId ?? "—"}</span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className="text-xs capitalize text-muted-foreground">{emp.employmentType}</span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className="text-sm font-medium text-foreground">KES {parseFloat(emp.basicSalary?.toString() ?? "0").toLocaleString()}</span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={`text-xs ${statusColors[emp.employmentStatus] ?? "bg-gray-100 text-gray-700"}`}>
                            {emp.employmentStatus.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/employees/${emp.id}`}>
                            <Button variant="ghost" size="sm" className="h-7 px-2">
                              <Eye className="w-3.5 h-3.5 mr-1" />View
                            </Button>
                          </Link>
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
