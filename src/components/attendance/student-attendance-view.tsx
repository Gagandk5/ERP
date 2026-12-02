import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface StudentSubjectSummary {
  subjectId: string;
  code: string;
  name: string;
  totalClasses: number;
  attended: number;
  percentage: number | null;
}

interface StudentAttendanceViewProps {
  studentName: string | null;
  rollNumber: string | null;
  minAttendancePercentage: number;
  summaries: StudentSubjectSummary[];
}

export function StudentAttendanceView({
  studentName,
  rollNumber,
  minAttendancePercentage,
  summaries,
}: StudentAttendanceViewProps) {
  if (!studentName) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal Attendance</CardTitle>
          <CardDescription>
            Your user account is not yet linked to a student enrollment record.
            Contact your administrator to link your profile.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const totalClasses = summaries.reduce((acc, s) => acc + s.totalClasses, 0);
  const totalAttended = summaries.reduce((acc, s) => acc + s.attended, 0);
  const overallPercentage =
    totalClasses > 0
      ? Math.round((totalAttended / totalClasses) * 1000) / 10
      : null;
  const overallShortage =
    overallPercentage !== null && overallPercentage < minAttendancePercentage;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-lg">
              {studentName} ({rollNumber})
            </CardTitle>
            <CardDescription>
              Required threshold: {minAttendancePercentage}%
            </CardDescription>
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold tracking-tight">
              {overallPercentage !== null
                ? `${overallPercentage.toFixed(1)}%`
                : "N/A"}
            </div>
            {overallPercentage !== null &&
              (overallShortage ? (
                <Badge variant="destructive" className="mt-1 gap-1">
                  <AlertTriangle className="size-3" />
                  Shortage
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="mt-1 gap-1 border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <CheckCircle2 className="size-3" />
                  Eligible
                </Badge>
              ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Attended</TableHead>
                  <TableHead className="text-right">Percentage</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summaries.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No attendance sessions recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  summaries.map((item) => {
                    const isShortage =
                      item.percentage !== null &&
                      item.percentage < minAttendancePercentage;
                    return (
                      <TableRow key={item.subjectId}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono">
                            {item.code}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">
                          {item.name}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {item.totalClasses}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {item.attended}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold">
                          {item.percentage !== null
                            ? `${item.percentage.toFixed(1)}%`
                            : "N/A"}
                        </TableCell>
                        <TableCell>
                          {item.percentage === null ? (
                            <Badge variant="outline">No Classes</Badge>
                          ) : isShortage ? (
                            <Badge variant="destructive">Shortage</Badge>
                          ) : (
                            <Badge variant="secondary">Eligible</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
