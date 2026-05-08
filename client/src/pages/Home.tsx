import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl, resolveRoleHomePath } from "@/const";
import { Button } from "@/components/ui/button";
import { Building2, Users, Clock, DollarSign, Shield, BarChart3, ArrowRight, CheckCircle } from "lucide-react";
import { useLocation } from "wouter";
import { useEffect } from "react";

const features = [
  { icon: Users, title: "Employee Management", desc: "Complete employee lifecycle from onboarding to retirement with detailed profiles and employment history." },
  { icon: Clock, title: "Attendance Tracking", desc: "Real-time clock-in/clock-out with daily logs, monthly summaries and attendance analytics." },
  { icon: Building2, title: "Leave Management", desc: "Streamlined leave applications with automated approval workflows and balance tracking." },
  { icon: DollarSign, title: "Payroll Processing", desc: "Automated salary calculations with Kenya tax compliance, deductions and allowances." },
  { icon: Shield, title: "Role-Based Access", desc: "Secure access control for HR admins, department managers, employees and finance staff." },
  { icon: BarChart3, title: "Analytics & Reports", desc: "Comprehensive HR metrics, payroll summaries and attendance statistics at a glance." },
];

export default function Home() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate(resolveRoleHomePath(user?.role));
    }
  }, [isAuthenticated, loading, navigate, user?.role]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
              <Building2 className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <p className="font-bold text-foreground text-sm leading-tight">Nyeri County Government</p>
              <p className="text-muted-foreground text-xs">Human Resource Management System</p>
            </div>
          </div>
          <Button asChild>
            <a href={getLoginUrl()}>Sign In <ArrowRight className="w-4 h-4 ml-1" /></a>
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-20 lg:py-32">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 pointer-events-none" />
        <div className="container relative text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent-foreground text-sm font-medium border border-accent/20">
            <CheckCircle className="w-4 h-4 text-accent" />
            County Government of Nyeri — Official HRMS Portal
          </div>
          <h1 className="text-4xl lg:text-6xl font-bold text-foreground leading-tight max-w-4xl mx-auto">
            Manage Your Workforce with
            <span className="text-accent"> Precision & Elegance</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            A comprehensive Human Resource Management System designed for the County Government of Nyeri.
            Streamline HR operations, payroll processing, attendance tracking, and more.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="text-base px-8">
              <a href={getLoginUrl()}>Access HRMS Portal <ArrowRight className="w-5 h-5 ml-2" /></a>
            </Button>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border bg-card py-10">
        <div className="container">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
            {[
              { value: "10+", label: "HR Modules" },
              { value: "4", label: "User Roles" },
              { value: "100%", label: "Kenya Tax Compliant" },
              { value: "24/7", label: "System Availability" },
            ].map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="text-3xl font-bold text-primary">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="container space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-bold text-foreground">Everything You Need</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">A complete suite of HR tools designed for government operations.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <div key={feature.title} className="bg-card border border-border rounded-xl p-6 hover:shadow-md transition-shadow group">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                  <feature.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-primary">
        <div className="container text-center space-y-6">
          <h2 className="text-3xl font-bold text-primary-foreground">Ready to Get Started?</h2>
          <p className="text-primary-foreground/80 max-w-xl mx-auto">Sign in with your Nyeri County Government credentials to access the HRMS portal.</p>
          <Button asChild size="lg" variant="outline" className="bg-accent text-accent-foreground hover:bg-accent/90 border-accent">
            <a href={getLoginUrl()}>Sign In Now <ArrowRight className="w-5 h-5 ml-2" /></a>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8">
        <div className="container text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} County Government of Nyeri. All rights reserved.</p>
          <p className="mt-1">Human Resource Management System — Powered by Nyeri County ICT Department</p>
        </div>
      </footer>
    </div>
  );
}
