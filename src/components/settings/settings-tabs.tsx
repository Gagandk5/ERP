"use client";

import { InstitutionProfileTab } from "@/components/settings/institution-profile-tab";
import { UsersInvitesTab } from "@/components/settings/users-invites-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Institution, InstitutionInvite, Profile } from "@/types";

interface SettingsTabsProps {
  currentUser: Profile;
  institution: Institution;
  profiles: Profile[];
  invites: InstitutionInvite[];
}

export function SettingsTabs({
  currentUser,
  institution,
  profiles,
  invites,
}: SettingsTabsProps) {
  return (
    <Tabs defaultValue="profile" className="space-y-4">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
        <TabsTrigger value="profile">
          Institution Profile &amp; Rules
        </TabsTrigger>
        <TabsTrigger value="users">
          Users &amp; Invites ({profiles.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        <InstitutionProfileTab institution={institution} />
      </TabsContent>

      <TabsContent value="users">
        <UsersInvitesTab
          currentUser={currentUser}
          profiles={profiles}
          invites={invites}
        />
      </TabsContent>
    </Tabs>
  );
}
