"use client";

import { Lock } from "lucide-react";
import { AcademicYearsTab } from "@/components/academics/academic-years-tab";
import { BatchesTab } from "@/components/academics/batches-tab";
import { DepartmentsTab } from "@/components/academics/departments-tab";
import { ProgramsTab } from "@/components/academics/programs-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AcademicYear,
  BatchWithRelations,
  Department,
  ProgramWithDepartment,
} from "@/types";

interface AcademicsTabsProps {
  academicYears: AcademicYear[];
  departments: Department[];
  programs: ProgramWithDepartment[];
  batches: BatchWithRelations[];
  canManage: boolean;
}

export function AcademicsTabs({
  academicYears,
  departments,
  programs,
  batches,
  canManage,
}: AcademicsTabsProps) {
  return (
    <div className="space-y-6">
      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" />
          <span>
            Read-only view. Only Principals and Super Admins can add, edit, or
            delete academic configuration.
          </span>
        </div>
      )}

      <Tabs defaultValue="academic-years" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          <TabsTrigger value="academic-years">
            Academic Years ({academicYears.length})
          </TabsTrigger>
          <TabsTrigger value="departments">
            Departments ({departments.length})
          </TabsTrigger>
          <TabsTrigger value="programs">
            Programs ({programs.length})
          </TabsTrigger>
          <TabsTrigger value="batches">
            Batches / Sections ({batches.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="academic-years">
          <AcademicYearsTab
            academicYears={academicYears}
            canManage={canManage}
          />
        </TabsContent>

        <TabsContent value="departments">
          <DepartmentsTab departments={departments} canManage={canManage} />
        </TabsContent>

        <TabsContent value="programs">
          <ProgramsTab
            programs={programs}
            departments={departments}
            canManage={canManage}
          />
        </TabsContent>

        <TabsContent value="batches">
          <BatchesTab
            batches={batches}
            programs={programs}
            academicYears={academicYears}
            canManage={canManage}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
