"use client";

import { useState, useTransition } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { updateInstitutionSettingsAction } from "@/app/dashboard/settings/actions";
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
import type { Institution } from "@/types";

interface InstitutionProfileTabProps {
  institution: Institution;
}

export function InstitutionProfileTab({
  institution,
}: InstitutionProfileTabProps) {
  const currentThreshold =
    typeof institution.settings?.min_attendance_percentage === "number"
      ? institution.settings.min_attendance_percentage
      : 75;

  const [name, setName] = useState(institution.name);
  const [affiliation, setAffiliation] = useState(
    institution.affiliation_university ?? ""
  );
  const [address, setAddress] = useState(institution.address ?? "");
  const [logoUrl, setLogoUrl] = useState(institution.logo_url ?? "");
  const [minAttendance, setMinAttendance] = useState(String(currentThreshold));
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateInstitutionSettingsAction({
        name,
        affiliation_university: affiliation,
        address,
        logo_url: logoUrl,
        min_attendance_percentage: minAttendance,
      });

      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="text-base">
          Institution Profile &amp; Academic Rules
        </CardTitle>
        <CardDescription>
          Update your institution details and configurable attendance shortage
          threshold.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="inst-name">Institution Name</Label>
              <Input
                id="inst-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inst-code">Institution Code</Label>
              <Input
                id="inst-code"
                value={institution.code}
                disabled
                className="font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inst-affiliation">Affiliation University</Label>
              <Input
                id="inst-affiliation"
                placeholder="VTU Belagavi"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inst-threshold">
                Min Attendance Threshold (%)
              </Label>
              <Input
                id="inst-threshold"
                type="number"
                step="0.5"
                min={1}
                max={100}
                value={minAttendance}
                onChange={(e) => setMinAttendance(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-address">Campus Address</Label>
            <Input
              id="inst-address"
              placeholder="123 College Road, Bengaluru"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-logo">Logo URL (Optional)</Label>
            <Input
              id="inst-logo"
              type="url"
              placeholder="https://example.edu/logo.png"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
            />
          </div>
        </CardContent>

        <CardFooter className="border-t border-border pt-4">
          <Button type="submit" disabled={isPending} className="gap-1.5">
            <Save className="size-4" />
            {isPending ? "Saving..." : "Save Settings"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
