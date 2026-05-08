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
import { Star, Plus, TrendingUp, Award, Target, Users } from "lucide-react";
import { useForm } from "react-hook-form";

const ratingColors: Record<string, string> = {
  "1": "bg-red-100 text-red-800",
  "2": "bg-orange-100 text-orange-800",
  "3": "bg-amber-100 text-amber-800",
  "4": "bg-blue-100 text-blue-800",
  "5": "bg-emerald-100 text-emerald-800",
};

const ratingLabels: Record<string, string> = {
  "1": "Poor",
  "2": "Below Average",
  "3": "Average",
  "4": "Good",
  "5": "Excellent",
};

function StarRating({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <Star key={i} className={`w-4 h-4 ${i < value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`} />
      ))}
    </div>
  );
}

export default function Performance() {
  const { user } = useAuth();
  const role = user?.role ?? "employee";
  const isManager = ["admin", "hr_admin", "dept_manager"].includes(role);
  const [reviewOpen, setReviewOpen] = useState(false);

  const { data: employees } = trpc.employees.list.useQuery({}, { enabled: isManager });
  const { data: allReviews, refetch } = trpc.performance.list.useQuery({}, { enabled: isManager });
  const { data: myReviews } = trpc.performance.myReviews.useQuery();

  const createReview = trpc.performance.create.useMutation({
    onSuccess: () => { toast.success("Performance review submitted!"); setReviewOpen(false); refetch(); form.reset(); },
    onError: (e: any) => toast.error(e.message),
  });

  const form = useForm<any>();

  const ratingFields = [
    { name: "workQualityRating", label: "Work Quality" },
    { name: "productivityRating", label: "Productivity" },
    { name: "teamworkRating", label: "Teamwork" },
    { name: "communicationRating", label: "Communication" },
    { name: "initiativeRating", label: "Initiative" },
    { name: "attendanceRating", label: "Attendance & Punctuality" },
  ];

  const avgRating = allReviews?.length
    ? allReviews.reduce((sum: number, r: any) => sum + parseFloat(r.overallRating ?? "0"), 0) / allReviews.length
    : 0;

  return (
    <HRMSLayout title="Performance">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Performance Reviews</h2>
            <p className="text-muted-foreground text-sm">Evaluate and track employee performance</p>
          </div>
          {isManager && (
            <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4 mr-2" />New Review</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Create Performance Review</DialogTitle></DialogHeader>
                <form onSubmit={form.handleSubmit((data) => createReview.mutate({ ...data, employeeId: parseInt(data.employeeId) }))} className="space-y-4">
                  <div className="space-y-1">
                    <Label>Employee *</Label>
                    <Select onValueChange={(v) => form.setValue("employeeId", v)}>
                      <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                      <SelectContent>
                        {employees?.map((e: any) => <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Review Period *</Label>
                      <Input {...form.register("reviewPeriod", { required: true })} placeholder="Q1 2026" />
                    </div>
                    <div className="space-y-1">
                      <Label>Review Type *</Label>
                      <Select onValueChange={(v) => form.setValue("reviewType", v)} defaultValue="annual">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="annual">Annual</SelectItem>
                          <SelectItem value="mid_year">Mid-Year</SelectItem>
                          <SelectItem value="probation">Probation</SelectItem>
                          <SelectItem value="quarterly">Quarterly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold">Performance Ratings (1-5)</Label>
                    <div className="grid grid-cols-2 gap-3">
                      {ratingFields.map((field) => (
                        <div key={field.name} className="space-y-1">
                          <Label className="text-xs text-muted-foreground">{field.label}</Label>
                          <Select onValueChange={(v) => form.setValue(field.name, v)}>
                            <SelectTrigger className="h-8">
                              <SelectValue placeholder="Rate" />
                            </SelectTrigger>
                            <SelectContent>
                              {[1,2,3,4,5].map(n => <SelectItem key={n} value={n.toString()}>{n} - {ratingLabels[n.toString()]}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Strengths</Label>
                    <Textarea {...form.register("strengths")} rows={2} placeholder="Key strengths observed..." />
                  </div>
                  <div className="space-y-1">
                    <Label>Areas for Improvement</Label>
                    <Textarea {...form.register("areasForImprovement")} rows={2} placeholder="Areas needing development..." />
                  </div>
                  <div className="space-y-1">
                    <Label>Goals for Next Period</Label>
                    <Textarea {...form.register("goalsNextPeriod")} rows={2} placeholder="Goals and targets..." />
                  </div>
                  <div className="space-y-1">
                    <Label>Reviewer Comments</Label>
                    <Textarea {...form.register("reviewerComments")} rows={2} />
                  </div>
                  <div className="flex gap-3">
                    <Button type="submit" disabled={createReview.isPending} className="flex-1">
                      {createReview.isPending ? "Submitting..." : "Submit Review"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setReviewOpen(false)}>Cancel</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Reviews", value: (isManager ? allReviews : myReviews)?.length ?? 0, icon: Star, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Avg Rating", value: `${avgRating.toFixed(1)}/5`, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Excellent", value: (isManager ? allReviews : myReviews)?.filter((r: any) => parseFloat(r.overallRating ?? "0") >= 4.5).length ?? 0, icon: Award, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Needs Improvement", value: (isManager ? allReviews : myReviews)?.filter((r: any) => parseFloat(r.overallRating ?? "0") < 3).length ?? 0, icon: Target, color: "text-red-600", bg: "bg-red-50" },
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
            {isManager && <TabsTrigger value="all">All Reviews</TabsTrigger>}
            <TabsTrigger value="mine">My Reviews</TabsTrigger>
          </TabsList>

          {isManager && (
            <TabsContent value="all" className="mt-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {!allReviews || allReviews.length === 0 ? (
                  <div className="col-span-2 text-center py-12 text-muted-foreground">
                    <Star className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p>No performance reviews yet</p>
                  </div>
                ) : (
                  allReviews.map((review: any) => (
                    <ReviewCard key={review.id} review={review} />
                  ))
                )}
              </div>
            </TabsContent>
          )}

          <TabsContent value="mine" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {!myReviews || myReviews.length === 0 ? (
                <div className="col-span-2 text-center py-12 text-muted-foreground">
                  <Star className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p>No performance reviews yet</p>
                </div>
              ) : (
                myReviews.map((review: any) => (
                  <ReviewCard key={review.id} review={review} />
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </HRMSLayout>
  );
}

function ReviewCard({ review }: { review: any }) {
  const overall = parseFloat(review.overallRating ?? "0");
  const ratingKey = Math.round(overall).toString();

  return (
    <Card className="border-border hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="font-semibold text-foreground">Employee #{review.employeeId}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{review.reviewPeriod} · {review.reviewType?.replace("_", " ")}</p>
          </div>
          <div className="text-right">
            <Badge className={`text-xs ${ratingColors[ratingKey] ?? "bg-gray-100 text-gray-700"}`}>
              {ratingLabels[ratingKey] ?? "N/A"}
            </Badge>
            <div className="mt-1 flex justify-end">
              <StarRating value={Math.round(overall)} />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs mb-3">
          {[
            { label: "Quality", value: review.workQualityRating },
            { label: "Productivity", value: review.productivityRating },
            { label: "Teamwork", value: review.teamworkRating },
          ].map(item => (
            <div key={item.label} className="bg-muted/50 rounded p-2 text-center">
              <p className="text-muted-foreground">{item.label}</p>
              <p className="font-bold text-foreground mt-0.5">{item.value ?? "—"}/5</p>
            </div>
          ))}
        </div>
        {review.strengths && (
          <div className="mb-2">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Strengths</p>
            <p className="text-xs text-foreground bg-emerald-50 rounded p-2">{review.strengths}</p>
          </div>
        )}
        {review.areasForImprovement && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">Areas for Improvement</p>
            <p className="text-xs text-foreground bg-amber-50 rounded p-2">{review.areasForImprovement}</p>
          </div>
        )}
        <p className="text-xs text-muted-foreground mt-3">{new Date(review.createdAt).toLocaleDateString()}</p>
      </CardContent>
    </Card>
  );
}
