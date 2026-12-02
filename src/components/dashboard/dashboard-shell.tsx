"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Calendar,
  LogOut,
  Menu,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { signOutAction } from "@/app/dashboard/actions";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { ROLE_LABELS } from "@/lib/navigation";
import type { AcademicYear, Institution, Profile } from "@/types";

interface DashboardShellProps {
  profile: Profile;
  institution: Institution;
  activeAcademicYear: AcademicYear | null;
  children: React.ReactNode;
}

function SidebarBrand({ institution }: { institution: Institution }) {
  return (
    <div className="flex h-16 items-center gap-2.5 px-4">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Building2 className="size-4" />
      </div>
      <div className="min-w-0">
        <Link
          href="/dashboard"
          className="block truncate text-sm font-semibold tracking-tight text-foreground"
        >
          UniERP
        </Link>
        <p className="truncate text-xs text-muted-foreground">
          {institution.code}
        </p>
      </div>
    </div>
  );
}

export function DashboardShell({
  profile,
  institution,
  activeAcademicYear,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSignOut = () => {
    startTransition(async () => {
      await signOutAction();
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-card">
        <SidebarBrand institution={institution} />
        <Separator />
        <SidebarNav role={profile.role} />
        <Separator />
        <div className="p-4 text-xs text-muted-foreground">
          <p className="truncate font-medium text-foreground">
            {institution.name}
          </p>
          {institution.affiliation_university && (
            <p className="mt-0.5 truncate">
              {institution.affiliation_university}
            </p>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col md:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile Collapsible Sidebar */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetHeader className="p-0">
                  <SheetTitle className="sr-only">UniERP Navigation</SheetTitle>
                  <SidebarBrand institution={institution} />
                </SheetHeader>
                <Separator />
                <SidebarNav
                  role={profile.role}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-foreground sm:text-base">
                {institution.name}
              </span>

              {activeAcademicYear ? (
                <Badge
                  variant="secondary"
                  className="gap-1.5 font-medium text-xs"
                >
                  <Calendar className="size-3 text-muted-foreground" />
                  <span>AY {activeAcademicYear.name}</span>
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="gap-1.5 border-amber-500/50 bg-amber-50 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <AlertTriangle className="size-3" />
                  <span>No Active Year</span>
                </Badge>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-sm font-medium text-foreground">
                {profile.full_name}
              </span>
              <Badge variant="outline" className="text-xs font-medium">
                {ROLE_LABELS[profile.role]}
              </Badge>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={isPending}
              className="gap-1.5"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">
                {isPending ? "Signing out..." : "Sign Out"}
              </span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
