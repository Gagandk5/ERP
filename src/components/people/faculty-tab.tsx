"use client";

import { useMemo, useState, useTransition } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createFacultyAction,
  deleteFacultyAction,
  updateFacultyAction,
} from "@/app/dashboard/people/actions";
import { DeletePersonDialog } from "@/components/people/delete-person-dialog";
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
import type { Department, FacultyWithDepartment } from "@/types";

interface FacultyTabProps {
  faculty: FacultyWithDepartment[];
  departments: Department[];
}

export function FacultyTab({ faculty, departments }: FacultyTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FacultyWithDepartment | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<FacultyWithDepartment | null>(null);

  const [employeeCode, setEmployeeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [departmentId, setDepartmentId] = useState<string>("none");
  const [designation, setDesignation] = useState("Assistant Professor");
  const [joiningDate, setJoiningDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isPending, startTransition] = useTransition();

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faculty.filter((member) => {
      const matchesDepartment =
        departmentFilter === "all"
          ? true
          : departmentFilter === "unassigned"
            ? member.department_id === null
            : member.department_id === departmentFilter;

      if (!matchesDepartment) return false;
      if (!q) return true;

      return (
        member.full_name.toLowerCase().includes(q) ||
        member.employee_code.toLowerCase().includes(q)
      );
    });
  }, [faculty, searchQuery, departmentFilter]);

  const openCreate = () => {
    setEditing(null);
    setEmployeeCode("");
    setFullName("");
    setEmail("");
    setPhone("");
    setDepartmentId(departments[0]?.id ?? "none");
    setDesignation("Assistant Professor");
    setJoiningDate("");
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (member: FacultyWithDepartment) => {
    setEditing(member);
    setEmployeeCode(member.employee_code);
    setFullName(member.full_name);
    setEmail(member.email);
    setPhone(member.phone ?? "");
    setDepartmentId(member.department_id ?? "none");
    setDesignation(member.designation);
    setJoiningDate(member.joining_date ?? "");
    setIsActive(member.is_active);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        employee_code: employeeCode,
        full_name: fullName,
        email,
        phone,
        department_id: departmentId === "none" ? "" : departmentId,
        designation,
        joining_date: joiningDate,
        is_active: isActive,
      };

      const result = editing
        ? await updateFacultyAction({ id: editing.id, ...payload })
        : await createFacultyAction(payload);

      if (result.ok) {
        toast.success(result.message);
        setFormOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Faculty</h2>
          <p className="text-sm text-muted-foreground">
            Manage teaching staff, designations, and department assignments.
          </p>
        </div>

        <Button size="sm" onClick={openCreate} className="gap-1.5">
          <Plus className="size-4" />
          Add Faculty
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by faculty name or employee code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
        </div>

        <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
          <SelectTrigger className="w-full sm:w-64">
            <SelectValue placeholder="Filter by department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={dept.id}>
                {dept.name} ({dept.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee Code</TableHead>
              <TableHead>Full Name</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Designation</TableHead>
              <TableHead>Email / Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredFaculty.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-24 text-center text-muted-foreground"
                >
                  {faculty.length === 0
                    ? "No faculty members added yet."
                    : "No faculty members match your search or filter."}
                </TableCell>
              </TableRow>
            ) : (
              filteredFaculty.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {member.employee_code}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {member.full_name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {member.department
                      ? `${member.department.name} (${member.department.code})`
                      : "Unassigned"}
                  </TableCell>
                  <TableCell>{member.designation}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div>{member.email}</div>
                    {member.phone && (
                      <div className="font-mono">{member.phone}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    {member.is_active ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Edit ${member.full_name}`}
                        onClick={() => openEdit(member)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Delete ${member.full_name}`}
                        onClick={() => setDeleteTarget(member)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editing ? "Edit Faculty Member" : "Add Faculty Member"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Update the faculty profile and department assignment."
                  : "Register a new faculty member in the directory."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fac-code">Employee Code</Label>
                  <Input
                    id="fac-code"
                    placeholder="FAC-101"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fac-name">Full Name</Label>
                  <Input
                    id="fac-name"
                    placeholder="Dr. Vikram Menon"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fac-dept">Department</Label>
                  <Select value={departmentId} onValueChange={setDepartmentId}>
                    <SelectTrigger id="fac-dept" className="w-full">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unassigned</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name} ({dept.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fac-designation">Designation</Label>
                  <Input
                    id="fac-designation"
                    placeholder="Assistant Professor"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fac-email">Email</Label>
                  <Input
                    id="fac-email"
                    type="email"
                    placeholder="vikram@college.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fac-phone">Phone</Label>
                  <Input
                    id="fac-phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="fac-joining">Joining Date</Label>
                  <Input
                    id="fac-joining"
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                  />
                </div>
                <label className="flex h-9 items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  Active faculty member
                </label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Saving..."
                  : editing
                    ? "Save Changes"
                    : "Create Faculty"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {deleteTarget && (
        <DeletePersonDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Delete Faculty Member"
          description={`Delete "${deleteTarget.full_name}" (${deleteTarget.employee_code})? This action cannot be undone.`}
          onConfirm={() => deleteFacultyAction({ id: deleteTarget.id })}
        />
      )}
    </div>
  );
}
