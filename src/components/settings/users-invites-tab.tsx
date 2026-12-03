"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  createInviteAction,
  revokeInviteAction,
  updateProfileAccessAction,
} from "@/app/dashboard/settings/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROLE_LABELS } from "@/lib/navigation";
import { INVITABLE_ROLES, MANAGEABLE_ROLES } from "@/lib/validations/settings";
import type { InstitutionInvite, Profile, UserRole } from "@/types";

interface UsersInvitesTabProps {
  currentUser: Profile;
  profiles: Profile[];
  invites: InstitutionInvite[];
}

export function UsersInvitesTab({
  currentUser,
  profiles,
  invites,
}: UsersInvitesTabProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteFullName, setInviteFullName] = useState("");
  const [inviteRole, setInviteRole] =
    useState<(typeof INVITABLE_ROLES)[number]>("faculty");

  const [roleEdits, setRoleEdits] = useState<Record<string, UserRole>>({});
  const [activeEdits, setActiveEdits] = useState<Record<string, boolean>>({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const pendingInvites = invites.filter((i) => i.accepted_at === null);

  const handleCreateInvite = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createInviteAction({
        email: inviteEmail,
        full_name: inviteFullName,
        role: inviteRole,
      });

      if (result.ok) {
        toast.success(result.message);
        setInviteEmail("");
        setInviteFullName("");
        setInviteRole("faculty");
        setInviteOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleRevokeInvite = (invite: InstitutionInvite) => {
    startTransition(async () => {
      const result = await revokeInviteAction({ id: invite.id });
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleSaveProfileAccess = (target: Profile) => {
    const nextRole = roleEdits[target.id] ?? target.role;
    const nextActive = activeEdits[target.id] ?? target.is_active;

    setSavingUserId(target.id);
    startTransition(async () => {
      const result = await updateProfileAccessAction({
        profile_id: target.id,
        role: nextRole,
        is_active: nextActive,
      });
      setSavingUserId(null);

      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="space-y-8">
      {/* Pending Invitations */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Pending Invitations</h2>
            <p className="text-sm text-muted-foreground">
              Pre-authorize HODs, faculty, accountants, or students. When they
              register or sign in, they can join your institution in one click.
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => setInviteOpen(true)}
            className="gap-1.5"
          >
            <UserPlus className="size-4" />
            Invite Member
          </Button>
        </div>

        <div className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Full Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Assigned Role</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingInvites.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-20 text-center text-muted-foreground"
                  >
                    No pending invitations.
                  </TableCell>
                </TableRow>
              ) : (
                pendingInvites.map((invite) => (
                  <TableRow key={invite.id}>
                    <TableCell className="font-medium">
                      {invite.full_name}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {invite.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {ROLE_LABELS[invite.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {invite.created_at.slice(0, 10)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Revoke invite for ${invite.email}`}
                        onClick={() => handleRevokeInvite(invite)}
                        disabled={isPending}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Active & Inactive Institution Users */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-semibold">Institution Users</h2>
          <p className="text-sm text-muted-foreground">
            Manage roles and active access for registered institution users.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Full Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map((member) => {
                const isSelf = member.id === currentUser.id;
                const lockedSuperAdmin =
                  member.role === "super_admin" &&
                  currentUser.role !== "super_admin";
                const cannotEdit = isSelf || lockedSuperAdmin;

                const selectedRole = roleEdits[member.id] ?? member.role;
                const selectedActive =
                  activeEdits[member.id] ?? member.is_active;
                const hasChanges =
                  selectedRole !== member.role ||
                  selectedActive !== member.is_active;

                const availableRoles =
                  currentUser.role === "super_admin"
                    ? MANAGEABLE_ROLES
                    : INVITABLE_ROLES;

                return (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span>{member.full_name}</span>
                        {isSelf && (
                          <Badge variant="secondary" className="text-[10px]">
                            You
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {member.email}
                    </TableCell>
                    <TableCell>
                      {cannotEdit ? (
                        <Badge variant="outline">
                          {ROLE_LABELS[member.role]}
                        </Badge>
                      ) : (
                        <Select
                          value={selectedRole}
                          onValueChange={(val) =>
                            setRoleEdits((prev) => ({
                              ...prev,
                              [member.id]: val as UserRole,
                            }))
                          }
                        >
                          <SelectTrigger className="h-8 w-40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {availableRoles.map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell>
                      {cannotEdit ? (
                        <Badge
                          variant={member.is_active ? "secondary" : "destructive"}
                        >
                          {member.is_active ? "Active" : "Suspended"}
                        </Badge>
                      ) : (
                        <label className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={selectedActive}
                            onChange={(e) =>
                              setActiveEdits((prev) => ({
                                ...prev,
                                [member.id]: e.target.checked,
                              }))
                            }
                            className="size-4 rounded border-input accent-primary"
                          />
                          <span>{selectedActive ? "Active" : "Suspended"}</span>
                        </label>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {cannotEdit ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <Button
                          size="sm"
                          variant={hasChanges ? "default" : "outline"}
                          disabled={!hasChanges || (isPending && savingUserId === member.id)}
                          onClick={() => handleSaveProfileAccess(member)}
                        >
                          {isPending && savingUserId === member.id
                            ? "Saving..."
                            : "Save"}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Invite Member Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateInvite} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Invite Member</DialogTitle>
              <DialogDescription>
                Pre-authorize an email address with an institutional role.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="inv-name">Full Name</Label>
                <Input
                  id="inv-name"
                  placeholder="Prof. Kavita Hegde"
                  value={inviteFullName}
                  onChange={(e) => setInviteFullName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-email">Email Address</Label>
                <Input
                  id="inv-email"
                  type="email"
                  placeholder="kavita@college.edu"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-role">Role</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(val) =>
                    setInviteRole(val as (typeof INVITABLE_ROLES)[number])
                  }
                >
                  <SelectTrigger id="inv-role" className="w-full">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {INVITABLE_ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} className="gap-1.5">
                <Plus className="size-4" />
                {isPending ? "Creating..." : "Send Invitation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
