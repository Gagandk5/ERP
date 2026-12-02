"use client";

import { FacultyTab } from "@/components/people/faculty-tab";
import { StudentsTab } from "@/components/people/students-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  Batch,
  Department,
  FacultyWithDepartment,
  StudentWithBatch,
} from "@/types";

interface PeopleTabsProps {
  students: StudentWithBatch[];
  faculty: FacultyWithDepartment[];
  batches: Batch[];
  departments: Department[];
}

export function PeopleTabs({
  students,
  faculty,
  batches,
  departments,
}: PeopleTabsProps) {
  return (
    <Tabs defaultValue="students" className="space-y-4">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
        <TabsTrigger value="students">
          Students ({students.length})
        </TabsTrigger>
        <TabsTrigger value="faculty">Faculty ({faculty.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="students">
        <StudentsTab students={students} batches={batches} />
      </TabsContent>

      <TabsContent value="faculty">
        <FacultyTab faculty={faculty} departments={departments} />
      </TabsContent>
    </Tabs>
  );
}
