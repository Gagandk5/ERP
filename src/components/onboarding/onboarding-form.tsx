"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Building2, CheckCircle2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { signOutAction } from "@/app/dashboard/actions";
import {
  acceptInviteAction,
  onboardInstitutionAction,
} from "@/app/onboarding/actions";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS } from "@/lib/navigation";
import { onboardInstitutionSchema } from "@/lib/validations/onboarding";
import type { PendingInviteInfo } from "@/types";

interface OnboardingFormProps {
  userEmail: string;
  pendingInvite: PendingInviteInfo | null;
}

export function OnboardingForm({
  userEmail,
  pendingInvite,
}: OnboardingFormProps) {
  const router = useRouter();
  const [institutionName, setInstitutionName] = useState("");
  const [institutionCode, setInstitutionCode] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isAcceptingInvite, startAcceptInvite] = useTransition();
  const [isSigningOut, startSignOut] = useTransition();

  const handleAcceptInvite = () => {
    if (!pendingInvite) return;
    setError(null);

    startAcceptInvite(async () => {
      const result = await acceptInviteAction({ inviteId: pendingInvite.id });
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.replace("/dashboard");
      router.refresh();
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = onboardInstitutionSchema.safeParse({
      institutionName,
      institutionCode,
      affiliation,
      fullName,
      phone,
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Please review your details."
      );
      return;
    }

    startTransition(async () => {
      const result = await onboardInstitutionAction(parsed.data);
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.replace("/dashboard");
      router.refresh();
    });
  };

  const handleSignOut = () => {
    startSignOut(async () => {
      await signOutAction();
    });
  };

  return (
    <div className="w-full max-w-xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Building2 className="size-4" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-foreground">
              UniERP
            </span>
            <p className="text-xs text-muted-foreground">{userEmail}</p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSignOut}
          disabled={isSigningOut}
          className="gap-1.5"
        >
          <LogOut className="size-3.5" />
          <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
        </Button>
      </div>

      {pendingInvite && (
        <Card className="border-emerald-500/40 bg-emerald-50/40 shadow-sm dark:bg-emerald-950/20">
          <CardHeader className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
                Pending Institution Invitation
              </CardTitle>
              <Badge variant="secondary">
                {ROLE_LABELS[pendingInvite.role]}
              </Badge>
            </div>
            <CardDescription>
              You have been invited to join{" "}
              <span className="font-medium text-foreground">
                {pendingInvite.institution_name} (
                {pendingInvite.institution_code})
              </span>{" "}
              as{" "}
              <span className="font-medium text-foreground">
                {pendingInvite.full_name}
              </span>
              .
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button
              type="button"
              onClick={handleAcceptInvite}
              disabled={isAcceptingInvite}
              className="w-full"
            >
              {isAcceptingInvite
                ? "Joining Institution..."
                : `Accept Invitation & Join ${pendingInvite.institution_code}`}
            </Button>
          </CardFooter>
        </Card>
      )}

      <Card className="border-border/80 shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-semibold tracking-tight">
            {pendingInvite ? "Or Register a New College" : "College Onboarding"}
          </CardTitle>
          <CardDescription>
            Register your institution details and initialize your Principal
            account.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="onboard-inst-name">Institution Name</Label>
              <Input
                id="onboard-inst-name"
                placeholder="Model Institute of Technology"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="onboard-inst-code">Unique Short Code</Label>
                <Input
                  id="onboard-inst-code"
                  placeholder="MIT-BLR"
                  value={institutionCode}
                  onChange={(e) =>
                    setInstitutionCode(e.target.value.toUpperCase())
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="onboard-affiliation">
                  Affiliation University{" "}
                  <span className="text-muted-foreground">(Optional)</span>
                </Label>
                <Input
                  id="onboard-affiliation"
                  placeholder="VTU Belagavi"
                  value={affiliation}
                  onChange={(e) => setAffiliation(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="onboard-full-name">Principal Full Name</Label>
                <Input
                  id="onboard-full-name"
                  placeholder="Dr. Ananya Rao"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="onboard-phone">
                  Phone{" "}
                  <span className="text-muted-foreground">(Optional)</span>
                </Label>
                <Input
                  id="onboard-phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
          </CardContent>

          <CardFooter className="pt-2">
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending
                ? "Initializing Institution..."
                : "Complete Onboarding & Enter Dashboard"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
