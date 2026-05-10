import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Map,
  Package,
  Users,
  BarChart3,
  Settings,
  CalendarClock
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/boletas", label: "Boletas", icon: Map },
  { href: "/inventario", label: "Inventario", icon: Package },
  { href: "/proveedores", label: "Proveedores", icon: Users },
  { href: "/reprogramaciones", label: "Reprogramaciones", icon: CalendarClock },
  { href: "/kpis", label: "KPIs", icon: BarChart3 },
];

export function Sidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const items = [...navItems];
  if (user?.role === "admin") {
    items.push({ href: "/configuracion", label: "Configuración", icon: Settings });
  }

  return (
    <div className="w-64 bg-sidebar text-sidebar-foreground flex flex-col">
      <div className="p-4 border-b border-sidebar-border">
        <h1 className="text-xl font-bold font-sans tracking-tight">DSP Sistema</h1>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {items.map((item) => {
          const isActive = location.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer ${
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "hover:bg-sidebar-accent/50 text-sidebar-foreground/80 hover:text-sidebar-foreground"
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon className="h-5 w-5" />
                <span className="font-medium">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-sidebar-border text-sm text-sidebar-foreground/60">
        <div>{user?.username}</div>
        <div className="capitalize text-xs">{user?.role}</div>
      </div>
    </div>
  );
}
