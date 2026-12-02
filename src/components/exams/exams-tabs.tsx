"use client";

import { ManageExamsTab } from "@/components/exams/manage-exams-tab";
import { MarksEntryTab } from "@/components/exams/marks-entry-tab";
import { ResultsTab } from "@/components/exams/results-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AcademicYear,
  Batch,
  ExamMarkWithRelations,
  ExamWithRelations,
  Institution,
  Program,
  Student,
  Subject,
} from "@/types";

interface ExamsTabsProps {
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  exams: ExamWithRelations[];
  batches: Batch[];
  subjects: Subject[];
  students: Student[];
  marks: ExamMarkWithRelations[];
  academicYears: AcademicYear[];
  programs: Program[];
  canManageExams: boolean;
}

export function ExamsTabs({
  institution,
  exams,
  batches,
  subjects,
  students,
  marks,
  academicYears,
  programs,
  canManageExams,
}: ExamsTabsProps) {
  return (
    <Tabs defaultValue="marks" className="space-y-4">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
        <TabsTrigger value="marks">Enter Marks</TabsTrigger>
        <TabsTrigger value="results">Results &amp; Grade Sheets</TabsTrigger>
        <TabsTrigger value="manage">
          Manage Exams ({exams.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="marks">
        <MarksEntryTab
          exams={exams}
          batches={batches}
          subjects={subjects}
          students={students}
          marks={marks}
        />
      </TabsContent>

      <TabsContent value="results">
        <ResultsTab
          institution={institution}
          exams={exams}
          batches={batches}
          students={students}
          marks={marks}
        />
      </TabsContent>

      <TabsContent value="manage">
        <ManageExamsTab
          exams={exams}
          academicYears={academicYears}
          programs={programs}
          canManage={canManageExams}
        />
      </TabsContent>
    </Tabs>
  );
}
