"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Building2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { signOutAction } from "@/app/dashboard/actions";
import { onboardInstitutionAction } from "@/app/onboarding/actions";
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
import { onboardInstitutionSchema } from "@/lib/validations/onboarding";

interface OnboardingFormProps {
  userEmail: string;
}

export function OnboardingForm({ userEmail }: OnboardingFormProps) {
  const router = useRouter();
  const [institutionName, setInstitutionName] = useState("");
  const [institutionCode, setInstitutionCode] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSigningOut, startSignOut] = useTransition();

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

      <Card className="border-border/80 shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-semibold tracking-tight">
            College Onboarding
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
