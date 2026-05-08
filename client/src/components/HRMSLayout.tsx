import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  LayoutDashboard, Users, Building2, Clock, Calendar,
  DollarSign, CreditCard, Receipt, Star, BarChart3,
  Settings, LogOut, Menu, X, ChevronRight, Bell
} from "lucide-react";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
  badge?: string;
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Employees", href: "/employees", icon: Users, roles: ["admin", "hr_admin", "dept_manager"] },
  { label: "Departments", href: "/departments", icon: Building2, roles: ["admin", "hr_admin"] },
  { label: "Attendance", href: "/attendance", icon: Clock },
  { label: "Leave", href: "/leave", icon: Calendar },
  { label: "Payroll", href: "/payroll", icon: DollarSign, roles: ["admin", "hr_admin", "finance"] },
  { label: "Payments", href: "/payments", icon: CreditCard, roles: ["admin", "hr_admin", "finance"] },
  { label: "Receipts", href: "/receipts", icon: Receipt },
  { label: "Performance", href: "/performance", icon: Star },
  { label: "Reports", href: "/reports", icon: BarChart3, roles: ["admin", "hr_admin", "finance", "dept_manager"] },
  { label: "Settings", href: "/settings", icon: Settings, roles: ["admin", "hr_admin"] },
];

function getRoleLabel(role: string) {
  const labels: Record<string, string> = {
    admin: "Administrator", hr_admin: "HR Administrator",
    dept_manager: "Department Manager", employee: "Employee",
    finance: "Finance Staff", user: "User",
  };
  return labels[role] ?? role;
}

function getRoleBadgeColor(role: string) {
  const colors: Record<string, string> = {
    admin: "bg-red-100 text-red-800",
    hr_admin: "bg-blue-100 text-blue-800",
    dept_manager: "bg-purple-100 text-purple-800",
    employee: "bg-green-100 text-green-800",
    finance: "bg-amber-100 text-amber-800",
  };
  return colors[role] ?? "bg-gray-100 text-gray-800";
}

interface HRMSLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export default function HRMSLayout({ children, title }: HRMSLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [location] = useLocation();
  const { user, loading, isAuthenticated, logout } = useAuth();
  const { data: analytics } = trpc.analytics.hrSummary.useQuery(undefined, { enabled: isAuthenticated });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin mx-auto" />
          <p className="text-muted-foreground text-sm">Loading HRMS...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-6 max-w-md px-6">
          <div className="space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center mx-auto">
              <Building2 className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Nyeri County HRMS</h1>
            <p className="text-muted-foreground">Human Resource Management System</p>
          </div>
          <Button asChild size="lg" className="w-full">
            <a href={getLoginUrl()}>Sign In to Continue</a>
          </Button>
        </div>
      </div>
    );
  }

  const userRole = user?.role ?? "employee";
  const visibleNavItems = navItems.filter(item => !item.roles || item.roles.includes(userRole));

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center flex-shrink-0">
            <Building2 className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="text-sidebar-foreground font-semibold text-sm leading-tight truncate">Nyeri County</p>
            <p className="text-sidebar-foreground/50 text-xs truncate">HRMS Portal</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {visibleNavItems.map((item) => {
          const isActive = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                  : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
              )}
              onClick={() => setSidebarOpen(false)}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.badge && (
                <span className="text-xs bg-sidebar-primary/20 text-sidebar-primary px-1.5 py-0.5 rounded-full">{item.badge}</span>
              )}
              {analytics?.pendingLeaves && item.href === "/leave" && analytics.pendingLeaves > 0 && (userRole === "admin" || userRole === "hr_admin" || userRole === "dept_manager") && (
                <span className="text-xs bg-amber-500 text-white px-1.5 py-0.5 rounded-full">{analytics.pendingLeaves}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="px-3 py-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg">
          <Avatar className="w-8 h-8 flex-shrink-0">
            <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs font-semibold">
              {user?.name?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() ?? "U"}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sidebar-foreground text-sm font-medium truncate">{user?.name ?? "User"}</p>
            <p className="text-sidebar-foreground/50 text-xs truncate">{getRoleLabel(userRole)}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2 w-full rounded-lg text-sm text-sidebar-foreground/60 hover:text-red-400 hover:bg-red-500/10 transition-colors mt-1"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col bg-sidebar fixed inset-y-0 left-0 z-30 shadow-xl">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-sidebar flex flex-col shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-card border-b border-border px-4 lg:px-6 h-14 flex items-center gap-4 shadow-sm">
          <button
            className="lg:hidden p-1.5 rounded-md hover:bg-muted transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1">
            {title && <h1 className="text-base font-semibold text-foreground">{title}</h1>}
          </div>
          <div className="flex items-center gap-2">
            <span className={cn("text-xs px-2 py-1 rounded-full font-medium", getRoleBadgeColor(userRole))}>
              {getRoleLabel(userRole)}
            </span>
            <Avatar className="w-7 h-7">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {user?.name?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() ?? "U"}
              </AvatarFallback>
            </Avatar>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
