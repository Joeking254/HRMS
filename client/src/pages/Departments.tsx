import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Building2, Plus, Users, Briefcase, Edit, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";

export default function Departments() {
  const [deptOpen, setDeptOpen] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [selectedDept, setSelectedDept] = useState<string>("all");

  const { data: departments, refetch: refetchDepts } = trpc.departments.list.useQuery();
  const { data: positions, refetch: refetchPos } = trpc.positions.list.useQuery({ departmentId: selectedDept !== "all" ? parseInt(selectedDept) : undefined });

  const createDept = trpc.departments.create.useMutation({
    onSuccess: () => { toast.success("Department created"); setDeptOpen(false); refetchDepts(); deptForm.reset(); },
    onError: (e) => toast.error(e.message),
  });

  const createPos = trpc.positions.create.useMutation({
    onSuccess: () => { toast.success("Position created"); setPosOpen(false); refetchPos(); posForm.reset(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteDept = trpc.departments.delete.useMutation({
    onSuccess: () => { toast.success("Department deactivated"); refetchDepts(); },
    onError: (e) => toast.error(e.message),
  });

  const deptForm = useForm<any>();
  const posForm = useForm<any>();

  return (
    <HRMSLayout title="Departments & Positions">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Organization Structure</h2>
            <p className="text-muted-foreground text-sm">Manage departments and positions</p>
          </div>
        </div>

        <Tabs defaultValue="departments">
          <TabsList>
            <TabsTrigger value="departments" className="gap-2"><Building2 className="w-4 h-4" />Departments</TabsTrigger>
            <TabsTrigger value="positions" className="gap-2"><Briefcase className="w-4 h-4" />Positions</TabsTrigger>
          </TabsList>

          {/* Departments Tab */}
          <TabsContent value="departments" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <Dialog open={deptOpen} onOpenChange={setDeptOpen}>
                <DialogTrigger asChild>
                  <Button><Plus className="w-4 h-4 mr-2" />Add Department</Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader><DialogTitle>Create Department</DialogTitle></DialogHeader>
                  <form onSubmit={deptForm.handleSubmit((data) => createDept.mutate(data))} className="space-y-4">
                    <div className="space-y-1">
                      <Label>Department Name *</Label>
                      <Input {...deptForm.register("name", { required: true })} placeholder="e.g. Finance Department" />
                    </div>
                    <div className="space-y-1">
                      <Label>Department Code *</Label>
                      <Input {...deptForm.register("code", { required: true })} placeholder="e.g. FIN" />
                    </div>
                    <div className="space-y-1">
                      <Label>Description</Label>
                      <Textarea {...deptForm.register("description")} placeholder="Department description..." rows={3} />
                    </div>
                    <div className="flex gap-3">
                      <Button type="submit" disabled={createDept.isPending} className="flex-1">
                        {createDept.isPending ? "Creating..." : "Create"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setDeptOpen(false)}>Cancel</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {!departments || departments.length === 0 ? (
                <div className="col-span-3 text-center py-16 text-muted-foreground">
                  <Building2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>No departments yet. Create your first department.</p>
                </div>
              ) : (
                departments.map((dept) => (
                  <Card key={dept.id} className="border-border hover:shadow-md transition-shadow">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => deleteDept.mutate({ id: dept.id })}>
                            <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>
                      <h3 className="font-semibold text-foreground">{dept.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">Code: {dept.code}</p>
                      {dept.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{dept.description}</p>}
                      <div className="flex items-center gap-2 mt-3">
                        <Badge className="bg-emerald-100 text-emerald-800 text-xs">Active</Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          {/* Positions Tab */}
          <TabsContent value="positions" className="space-y-4 mt-4">
            <div className="flex items-center justify-between gap-4">
              <Select value={selectedDept} onValueChange={setSelectedDept}>
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Filter by department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments?.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Dialog open={posOpen} onOpenChange={setPosOpen}>
                <DialogTrigger asChild>
                  <Button><Plus className="w-4 h-4 mr-2" />Add Position</Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader><DialogTitle>Create Position</DialogTitle></DialogHeader>
                  <form onSubmit={posForm.handleSubmit((data) => createPos.mutate({ ...data, departmentId: parseInt(data.departmentId) }))} className="space-y-4">
                    <div className="space-y-1">
                      <Label>Position Title *</Label>
                      <Input {...posForm.register("title", { required: true })} placeholder="e.g. Senior Accountant" />
                    </div>
                    <div className="space-y-1">
                      <Label>Position Code *</Label>
                      <Input {...posForm.register("code", { required: true })} placeholder="e.g. FIN-SA-001" />
                    </div>
                    <div className="space-y-1">
                      <Label>Department *</Label>
                      <Select onValueChange={(v) => posForm.setValue("departmentId", v)}>
                        <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                        <SelectContent>
                          {departments?.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Grade Level</Label>
                      <Input {...posForm.register("gradeLevel")} placeholder="e.g. Grade 7" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Min Salary (KES)</Label>
                        <Input {...posForm.register("minSalary")} type="number" placeholder="30000" />
                      </div>
                      <div className="space-y-1">
                        <Label>Max Salary (KES)</Label>
                        <Input {...posForm.register("maxSalary")} type="number" placeholder="80000" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Description</Label>
                      <Textarea {...posForm.register("description")} rows={3} />
                    </div>
                    <div className="flex gap-3">
                      <Button type="submit" disabled={createPos.isPending} className="flex-1">
                        {createPos.isPending ? "Creating..." : "Create"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setPosOpen(false)}>Cancel</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <Card className="border-border">
              <CardContent className="p-0">
                {!positions || positions.length === 0 ? (
                  <div className="text-center py-16 text-muted-foreground">
                    <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No positions found.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Position</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Code</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden lg:table-cell">Grade</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Salary Range</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {positions.map((pos) => (
                          <tr key={pos.id} className="border-b border-border/50 hover:bg-muted/20">
                            <td className="px-4 py-3">
                              <p className="font-medium text-foreground">{pos.title}</p>
                              {pos.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{pos.description}</p>}
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{pos.code}</td>
                            <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">{pos.gradeLevel ?? "—"}</td>
                            <td className="px-4 py-3">
                              {pos.minSalary && pos.maxSalary
                                ? <span className="text-foreground">KES {parseFloat(pos.minSalary.toString()).toLocaleString()} – {parseFloat(pos.maxSalary.toString()).toLocaleString()}</span>
                                : <span className="text-muted-foreground">—</span>}
                            </td>
                            <td className="px-4 py-3">
                              <Badge className={pos.isActive ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700"}>
                                {pos.isActive ? "Active" : "Inactive"}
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
