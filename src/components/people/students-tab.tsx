"use client";

import { useMemo, useState, useTransition } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createStudentAction,
  deleteStudentAction,
  updateStudentAction,
} from "@/app/dashboard/people/actions";
import { DeletePersonDialog } from "@/components/people/delete-person-dialog";
import { ImportStudentsDialog } from "@/components/people/import-students-dialog";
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
import { STUDENT_STATUSES } from "@/lib/validations/people";
import type { Batch, StudentStatus, StudentWithBatch } from "@/types";

interface StudentsTabProps {
  students: StudentWithBatch[];
  batches: Batch[];
}

const STATUS_BADGE_CLASS: Record<StudentStatus, string> = {
  active:
    "border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  graduated:
    "border-slate-400/50 bg-secondary text-secondary-foreground",
  dropped:
    "border-border bg-muted text-muted-foreground",
  suspended:
    "border-destructive/40 bg-destructive/10 text-destructive",
};

export function StudentsTab({ students, batches }: StudentsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [batchFilter, setBatchFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentWithBatch | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentWithBatch | null>(
    null
  );

  const [rollNumber, setRollNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [batchId, setBatchId] = useState<string>("none");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");
  const [status, setStatus] = useState<StudentStatus>("active");
  const [isPending, startTransition] = useTransition();

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      const matchesBatch =
        batchFilter === "all"
          ? true
          : batchFilter === "unassigned"
            ? student.batch_id === null
            : student.batch_id === batchFilter;

      if (!matchesBatch) return false;
      if (!q) return true;

      return (
        student.full_name.toLowerCase().includes(q) ||
        student.roll_number.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, batchFilter]);

  const openCreate = () => {
    setEditing(null);
    setRollNumber("");
    setFullName("");
    setBatchId(batches[0]?.id ?? "none");
    setEmail("");
    setPhone("");
    setGuardianName("");
    setGuardianPhone("");
    setAdmissionDate("");
    setStatus("active");
    setFormOpen(true);
  };

  const openEdit = (student: StudentWithBatch) => {
    setEditing(student);
    setRollNumber(student.roll_number);
    setFullName(student.full_name);
    setBatchId(student.batch_id ?? "none");
    setEmail(student.email ?? "");
    setPhone(student.phone ?? "");
    setGuardianName(student.guardian_name ?? "");
    setGuardianPhone(student.guardian_phone ?? "");
    setAdmissionDate(student.admission_date ?? "");
    setStatus(student.status);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        roll_number: rollNumber,
        full_name: fullName,
        batch_id: batchId === "none" ? "" : batchId,
        email,
        phone,
        guardian_name: guardianName,
        guardian_phone: guardianPhone,
        admission_date: admissionDate,
        status,
      };

      const result = editing
        ? await updateStudentAction({ id: editing.id, ...payload })
        : await createStudentAction(payload);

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
          <h2 className="text-base font-semibold">Students</h2>
          <p className="text-sm text-muted-foreground">
            Manage enrolled students individually or import batches via CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportStudentsDialog batches={batches} />
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="size-4" />
            Add Student
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by student name or roll number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
        </div>

        <Select value={batchFilter} onValueChange={setBatchFilter}>
          <SelectTrigger className="w-full sm:w-64">
            <SelectValue placeholder="Filter by batch" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Batches</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {batches.map((batch) => (
              <SelectItem key={batch.id} value={batch.id}>
                {batch.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Roll Number</TableHead>
              <TableHead>Full Name</TableHead>
              <TableHead>Batch</TableHead>
              <TableHead>Email / Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredStudents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  {students.length === 0
                    ? "No students added yet."
                    : "No students match your search or filter."}
                </TableCell>
              </TableRow>
            ) : (
              filteredStudents.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {student.roll_number}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {student.full_name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {student.batch ? student.batch.name : "Unassigned"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div>{student.email || "—"}</div>
                    {student.phone && (
                      <div className="font-mono">{student.phone}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`capitalize ${STATUS_BADGE_CLASS[student.status]}`}
                    >
                      {student.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Edit ${student.full_name}`}
                        onClick={() => openEdit(student)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Delete ${student.full_name}`}
                        onClick={() => setDeleteTarget(student)}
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
                {editing ? "Edit Student" : "Add Student"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Update the student record details."
                  : "Register a new student in the institution directory."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="stu-roll">Roll Number</Label>
                  <Input
                    id="stu-roll"
                    placeholder="2026CSE001"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="stu-name">Full Name</Label>
                  <Input
                    id="stu-name"
                    placeholder="Aarav Sharma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="stu-batch">Batch</Label>
                  <Select value={batchId} onValueChange={setBatchId}>
                    <SelectTrigger id="stu-batch" className="w-full">
                      <SelectValue placeholder="Select batch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unassigned</SelectItem>
                      {batches.map((batch) => (
                        <SelectItem key={batch.id} value={batch.id}>
                          {batch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="stu-status">Status</Label>
                  <Select
                    value={status}
                    onValueChange={(val) => setStatus(val as StudentStatus)}
                  >
                    <SelectTrigger id="stu-status" className="w-full capitalize">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {STUDENT_STATUSES.map((item) => (
                        <SelectItem
                          key={item}
                          value={item}
                          className="capitalize"
                        >
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="stu-email">Email</Label>
                  <Input
                    id="stu-email"
                    type="email"
                    placeholder="student@college.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="stu-phone">Phone</Label>
                  <Input
                    id="stu-phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="stu-guardian-name">Guardian Name</Label>
                  <Input
                    id="stu-guardian-name"
                    placeholder="Rajesh Sharma"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="stu-guardian-phone">Guardian Phone</Label>
                  <Input
                    id="stu-guardian-phone"
                    type="tel"
                    placeholder="+91 98765 43211"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="stu-admission">Admission Date</Label>
                <Input
                  id="stu-admission"
                  type="date"
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                />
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
                    : "Create Student"}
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
          title="Delete Student"
          description={`Delete "${deleteTarget.full_name}" (${deleteTarget.roll_number})? This action cannot be undone.`}
          onConfirm={() => deleteStudentAction({ id: deleteTarget.id })}
        />
      )}
    </div>
  );
}
