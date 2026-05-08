import { useState } from "react";
import HRMSLayout from "@/components/HRMSLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Calendar, Plus, CheckCircle, XCircle, Clock, AlertCircle } from "lucide-react";
import { useForm } from "react-hook-form";

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-700",
};

export default function Leave() {
  const { user } = useAuth();
  const role = user?.role ?? "employee";
  const isManager = ["admin", "hr_admin", "dept_manager"].includes(role);
  const [applyOpen, setApplyOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: leaveTypes } = trpc.leave.types.useQuery();
  const { data: myLeaves, refetch: refetchMine } = trpc.leave.myApplications.useQuery();
  const { data: allLeaves, refetch: refetchAll } = trpc.leave.allApplications.useQuery(
    { status: statusFilter !== "all" ? statusFilter : undefined },
    { enabled: isManager }
  );

  const submitLeave = trpc.leave.submitApplication.useMutation({
    onSuccess: () => { toast.success("Leave application submitted!"); setApplyOpen(false); refetchMine(); form.reset(); },
    onError: (e) => toast.error(e.message),
  });

  const reviewLeave = trpc.leave.review.useMutation({
    onSuccess: () => { toast.success("Leave application updated"); refetchAll?.(); },
    onError: (e) => toast.error(e.message),
  });

  const { register, handleSubmit, setValue, watch, reset: formReset, formState: { errors } } = useForm<any>();
  const form = { reset: formReset };

  const startDate = watch("startDate");
  const endDate = watch("endDate");

  const calcDays = () => {
    if (!startDate || !endDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(0, diff);
  };

  const onSubmit = (data: any) => {
    const days = calcDays();
    submitLeave.mutate({ ...data, leaveTypeId: parseInt(data.leaveTypeId), daysRequested: days.toString() });
  };

  const pendingCount = isManager ? (allLeaves?.filter(l => l.status === "pending").length ?? 0) : (myLeaves?.filter(l => l.status === "pending").length ?? 0);

  return (
    <HRMSLayout title="Leave Management">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Leave Management</h2>
            <p className="text-muted-foreground text-sm">Manage leave applications and approvals</p>
          </div>
          <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Apply for Leave</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Apply for Leave</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1">
                  <Label>Leave Type *</Label>
                  <Select onValueChange={(v) => setValue("leaveTypeId", v)}>
                    <SelectTrigger><SelectValue placeholder="Select leave type" /></SelectTrigger>
                    <SelectContent>
                      {leaveTypes?.map(lt => (
                        <SelectItem key={lt.id} value={lt.id.toString()}>
                          {lt.name} ({lt.daysAllowed} days/year)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Start Date *</Label>
                    <Input {...register("startDate", { required: true })} type="date" />
                  </div>
                  <div className="space-y-1">
                    <Label>End Date *</Label>
                    <Input {...register("endDate", { required: true })} type="date" />
                  </div>
                </div>
                {calcDays() > 0 && (
                  <div className="bg-blue-50 text-blue-800 rounded-lg p-3 text-sm">
                    <strong>{calcDays()} day(s)</strong> of leave requested
                  </div>
                )}
                <div className="space-y-1">
                  <Label>Reason</Label>
                  <Textarea {...register("reason")} placeholder="Reason for leave..." rows={3} />
                </div>
                <div className="flex gap-3">
                  <Button type="submit" disabled={submitLeave.isPending} className="flex-1">
                    {submitLeave.isPending ? "Submitting..." : "Submit Application"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Pending", value: pendingCount, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Approved", value: (isManager ? allLeaves : myLeaves)?.filter(l => l.status === "approved").length ?? 0, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Rejected", value: (isManager ? allLeaves : myLeaves)?.filter(l => l.status === "rejected").length ?? 0, icon: XCircle, color: "text-red-600", bg: "bg-red-50" },
            { label: "Total", value: (isManager ? allLeaves : myLeaves)?.length ?? 0, icon: Calendar, color: "text-blue-600", bg: "bg-blue-50" },
          ].map(stat => (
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

        <Tabs defaultValue={isManager ? "all" : "mine"}>
          <TabsList>
            {isManager && <TabsTrigger value="all">All Applications</TabsTrigger>}
            <TabsTrigger value="mine">My Applications</TabsTrigger>
            <TabsTrigger value="types">Leave Types</TabsTrigger>
          </TabsList>

          {/* All Applications (Manager/Admin) */}
          {isManager && (
            <TabsContent value="all" className="mt-4 space-y-4">
              <div className="flex justify-end">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Filter status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Card className="border-border">
                <CardContent className="p-0">
                  {!allLeaves || allLeaves.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
                      <p>No leave applications found</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/30">
                            <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Employee</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Type</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Period</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden sm:table-cell">Days</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                            <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {allLeaves.map((app) => (
                            <tr key={app.id} className="border-b border-border/50 hover:bg-muted/20">
                              <td className="px-4 py-3 font-medium text-foreground">Employee #{app.employeeId}</td>
                              <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">Type #{app.leaveTypeId}</td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {new Date(app.startDate).toLocaleDateString()} – {new Date(app.endDate).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-3 text-foreground hidden sm:table-cell">{app.daysRequested}</td>
                              <td className="px-4 py-3">
                                <Badge className={`text-xs ${statusColors[app.status] ?? "bg-gray-100 text-gray-700"}`}>{app.status}</Badge>
                              </td>
                              <td className="px-4 py-3 text-right">
                                {app.status === "pending" && (
                                  <div className="flex gap-1 justify-end">
                                    <Button size="sm" className="h-7 px-2 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => reviewLeave.mutate({ id: app.id, status: "approved" })}>
                                      <CheckCircle className="w-3.5 h-3.5 mr-1" />Approve
                                    </Button>
                                    <Button size="sm" variant="destructive" className="h-7 px-2" onClick={() => reviewLeave.mutate({ id: app.id, status: "rejected" })}>
                                      <XCircle className="w-3.5 h-3.5 mr-1" />Reject
                                    </Button>
                                  </div>
                                )}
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
          )}

          {/* My Applications */}
          <TabsContent value="mine" className="mt-4">
            <Card className="border-border">
              <CardContent className="p-0">
                {!myLeaves || myLeaves.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p>No leave applications yet</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => setApplyOpen(true)}>
                      Apply for Leave
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Type</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Period</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Days</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase hidden md:table-cell">Applied</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myLeaves.map((app) => (
                          <tr key={app.id} className="border-b border-border/50 hover:bg-muted/20">
                            <td className="px-4 py-3 text-foreground">Type #{app.leaveTypeId}</td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {new Date(app.startDate).toLocaleDateString()} – {new Date(app.endDate).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 text-foreground">{app.daysRequested}</td>
                            <td className="px-4 py-3">
                              <Badge className={`text-xs ${statusColors[app.status] ?? "bg-gray-100 text-gray-700"}`}>{app.status}</Badge>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                              {new Date(app.createdAt).toLocaleDateString()}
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

          {/* Leave Types */}
          <TabsContent value="types" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {!leaveTypes || leaveTypes.length === 0 ? (
                <div className="col-span-3 text-center py-12 text-muted-foreground">
                  <AlertCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p>No leave types configured</p>
                </div>
              ) : (
                leaveTypes.map((lt) => (
                  <Card key={lt.id} className="border-border">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-foreground">{lt.name}</h3>
                        <Badge className={lt.isPaid ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700"}>
                          {lt.isPaid ? "Paid" : "Unpaid"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">Code: {lt.code}</p>
                      <p className="text-2xl font-bold text-primary mt-3">{lt.daysAllowed}</p>
                      <p className="text-xs text-muted-foreground">days per year</p>
                      {lt.description && <p className="text-xs text-muted-foreground mt-2 border-t border-border pt-2">{lt.description}</p>}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </HRMSLayout>
  );
}
