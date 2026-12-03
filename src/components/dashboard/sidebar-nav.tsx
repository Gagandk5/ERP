"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getNavItemsForRole, type NavIconKey } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

const NAV_ICONS: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  academics: GraduationCap,
  people: Users,
  attendance: ClipboardCheck,
  exams: FileCheck2,
  fees: CreditCard,
  audit: ShieldAlert,
  settings: Settings,
};

interface SidebarNavProps {
  role: UserRole;
  onNavigate?: () => void;
}

export function SidebarNav({ role, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const items = getNavItemsForRole(role);

  return (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {items.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const isActive =
          !item.disabled &&
          (item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href));

        if (item.disabled) {
          return (
            <div
              key={item.title}
              aria-disabled="true"
              className="flex cursor-not-allowed items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground/60 select-none"
            >
              <span className="flex items-center gap-3">
                <Icon className="size-4 shrink-0" />
                <span>{item.title}</span>
              </span>
              {item.badge && (
                <Badge
                  variant="outline"
                  className="h-5 px-1.5 text-[10px] font-normal text-muted-foreground/70"
                >
                  {item.badge}
                </Badge>
              )}
            </div>
          );
        }

        return (
          <Link
            key={item.title}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
