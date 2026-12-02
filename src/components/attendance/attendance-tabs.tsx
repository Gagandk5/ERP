"use client";

import { AttendanceRegisterTab } from "@/components/attendance/attendance-register-tab";
import { MarkAttendanceTab } from "@/components/attendance/mark-attendance-tab";
import { SubjectsTab } from "@/components/attendance/subjects-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AttendanceSessionWithRecords,
  Batch,
  Faculty,
  Program,
  Student,
  SubjectWithRelations,
} from "@/types";

interface AttendanceTabsProps {
  batches: Batch[];
  programs: Program[];
  faculty: Faculty[];
  subjects: SubjectWithRelations[];
  students: Student[];
  sessions: AttendanceSessionWithRecords[];
  minAttendancePercentage: number;
  canManageSubjects: boolean;
  todayDate: string;
}

export function AttendanceTabs({
  batches,
  programs,
  faculty,
  subjects,
  students,
  sessions,
  minAttendancePercentage,
  canManageSubjects,
  todayDate,
}: AttendanceTabsProps) {
  return (
    <Tabs defaultValue="mark" className="space-y-4">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
        <TabsTrigger value="mark">Mark Attendance</TabsTrigger>
        <TabsTrigger value="register">
          Register &amp; Shortage Report
        </TabsTrigger>
        <TabsTrigger value="subjects">
          Subjects ({subjects.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="mark">
        <MarkAttendanceTab
          batches={batches}
          subjects={subjects}
          students={students}
          sessions={sessions}
          todayDate={todayDate}
        />
      </TabsContent>

      <TabsContent value="register">
        <AttendanceRegisterTab
          batches={batches}
          subjects={subjects}
          students={students}
          sessions={sessions}
          minAttendancePercentage={minAttendancePercentage}
        />
      </TabsContent>

      <TabsContent value="subjects">
        <SubjectsTab
          subjects={subjects}
          programs={programs}
          faculty={faculty}
          canManage={canManageSubjects}
        />
      </TabsContent>
    </Tabs>
  );
}
