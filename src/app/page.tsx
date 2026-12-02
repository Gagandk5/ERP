import Link from "next/link";
import { CheckCircle2, Database, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const FOUNDATION_CHECKS = [
  {
    label: "Framework & Types",
    detail: "Next.js App Router, TypeScript strict mode, Tailwind CSS & shadcn/ui",
    status: "Ready",
    icon: CheckCircle2,
  },
  {
    label: "Supabase SSR Auth",
    detail: "Browser, server, and request session helpers configured",
    status: "Ready",
    icon: ShieldCheck,
  },
  {
    label: "Multi-Tenant Schema & RLS",
    detail: "institutions, profiles, academics, and immutable audit_logs",
    status: "Ready",
    icon: Database,
  },
] as const;

export default function Home() {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  return (
    <main className="flex flex-1 items-center justify-center bg-background px-6 py-16">
      <Card className="w-full max-w-lg border-border/80 shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              System Foundation
            </span>
            <Badge variant="secondary" className="gap-1.5 font-medium">
              <span className="size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              Operational
            </Badge>
          </div>
          <div className="space-y-1">
            <CardTitle className="text-3xl font-semibold tracking-tight">
              UniERP
            </CardTitle>
            <CardDescription className="text-sm">
              Universal Multi-Tenant College ERP Platform
            </CardDescription>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-4 pt-6">
          <ul className="space-y-3">
            {FOUNDATION_CHECKS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-muted/30 p-3"
                >
                  <div className="flex items-start gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-foreground/80" />
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium leading-none">
                        {item.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-xs">
                    {item.status}
                  </Badge>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            <span>Supabase Environment Variables</span>
            <span className="font-mono font-medium text-foreground">
              {supabaseConfigured ? "Configured" : "Pending (.env.local)"}
            </span>
          </div>
        </CardContent>

        <Separator />

        <CardFooter className="flex flex-col gap-2.5 pt-6 sm:flex-row">
          <Button asChild className="w-full sm:flex-1">
            <Link href="/login">Sign In</Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:flex-1">
            <Link href="/register">Register Your College</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
