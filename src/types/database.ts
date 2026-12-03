export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole =
  | "super_admin"
  | "principal"
  | "hod"
  | "faculty"
  | "accountant"
  | "student";

export type InstitutionSettings = {
  min_attendance_percentage?: number;
  [key: string]: Json | undefined;
};

export type Institution = {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
  address: string | null;
  affiliation_university: string | null;
  settings: InstitutionSettings;
  created_at: string;
};

export type Profile = {
  id: string;
  institution_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
};

export type AuditLog = {
  id: string;
  institution_id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_data: Json | null;
  new_data: Json | null;
  created_at: string;
};

export type AcademicYear = {
  id: string;
  institution_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
};

export type Department = {
  id: string;
  institution_id: string;
  name: string;
  code: string;
  hod_id: string | null;
  created_at: string;
};

export type Program = {
  id: string;
  institution_id: string;
  department_id: string;
  name: string;
  code: string;
  duration_years: number;
  total_semesters: number;
  created_at: string;
};

export type Batch = {
  id: string;
  institution_id: string;
  program_id: string;
  academic_year_id: string;
  semester: number;
  section: string;
  name: string;
  created_at: string;
};

export type ProgramWithDepartment = Program & {
  department: Pick<Department, "id" | "name" | "code"> | null;
};

export type BatchWithRelations = Batch & {
  program: Pick<Program, "id" | "name" | "code" | "total_semesters"> | null;
  academic_year: Pick<AcademicYear, "id" | "name" | "is_current"> | null;
};

export type StudentStatus = "active" | "graduated" | "dropped" | "suspended";

export type Student = {
  id: string;
  institution_id: string;
  profile_id: string | null;
  batch_id: string | null;
  roll_number: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  admission_date: string | null;
  status: StudentStatus;
  created_at: string;
};

export type Faculty = {
  id: string;
  institution_id: string;
  profile_id: string | null;
  department_id: string | null;
  employee_code: string;
  full_name: string;
  email: string;
  phone: string | null;
  designation: string;
  joining_date: string | null;
  is_active: boolean;
  created_at: string;
};

export type StudentWithBatch = Student & {
  batch: Pick<Batch, "id" | "name"> | null;
};

export type FacultyWithDepartment = Faculty & {
  department: Pick<Department, "id" | "name" | "code"> | null;
};

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export type Subject = {
  id: string;
  institution_id: string;
  program_id: string;
  semester: number;
  code: string;
  name: string;
  credits: number;
  faculty_id: string | null;
  created_at: string;
};

export type AttendanceSession = {
  id: string;
  institution_id: string;
  batch_id: string;
  subject_id: string;
  session_date: string;
  period_number: number;
  topic: string | null;
  marked_by: string;
  created_at: string;
};

export type AttendanceRecord = {
  id: string;
  institution_id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  remarks: string | null;
  created_at: string;
};

export type SubjectWithRelations = Subject & {
  program: Pick<Program, "id" | "name" | "code" | "total_semesters"> | null;
  faculty: Pick<Faculty, "id" | "full_name" | "employee_code"> | null;
};

export type AttendanceSessionWithRecords = AttendanceSession & {
  records: Pick<
    AttendanceRecord,
    "id" | "student_id" | "status" | "remarks"
  >[];
};

export type FeeInvoiceStatus =
  | "pending"
  | "partial"
  | "paid"
  | "overdue"
  | "waived";

export type FeePaymentMethod =
  | "cash"
  | "upi"
  | "bank_transfer"
  | "card"
  | "cheque";

export type FeeStructure = {
  id: string;
  institution_id: string;
  academic_year_id: string;
  program_id: string;
  semester: number;
  name: string;
  amount: number;
  due_date: string;
  created_at: string;
};

export type FeeInvoice = {
  id: string;
  institution_id: string;
  student_id: string;
  fee_structure_id: string;
  invoice_number: string;
  amount_due: number;
  discount_amount: number;
  amount_paid: number;
  due_date: string;
  status: FeeInvoiceStatus;
  created_at: string;
};

export type FeePayment = {
  id: string;
  institution_id: string;
  invoice_id: string;
  student_id: string;
  receipt_number: string;
  amount: number;
  payment_date: string;
  payment_method: FeePaymentMethod;
  reference_number: string | null;
  remarks: string | null;
  recorded_by: string;
  created_at: string;
};

export type FeeStructureWithRelations = FeeStructure & {
  academic_year: Pick<AcademicYear, "id" | "name" | "is_current"> | null;
  program: Pick<Program, "id" | "name" | "code" | "total_semesters"> | null;
};

export type FeeInvoiceWithRelations = FeeInvoice & {
  student: {
    id: string;
    roll_number: string;
    full_name: string;
    batch_id: string | null;
    batch: Pick<Batch, "id" | "name"> | null;
  } | null;
  fee_structure: Pick<FeeStructure, "id" | "name" | "semester"> | null;
};

export type FeePaymentWithRelations = FeePayment & {
  student: Pick<Student, "id" | "roll_number" | "full_name"> | null;
  invoice: {
    id: string;
    invoice_number: string;
    fee_structure: Pick<FeeStructure, "id" | "name"> | null;
  } | null;
};

export type ExamType = "internal" | "midterm" | "practical" | "final";

export type ExamStatus = "draft" | "published";

export type Exam = {
  id: string;
  institution_id: string;
  academic_year_id: string;
  program_id: string;
  semester: number;
  name: string;
  exam_type: ExamType;
  max_marks: number;
  passing_marks: number;
  exam_date: string | null;
  status: ExamStatus;
  created_at: string;
};

export type ExamMark = {
  id: string;
  institution_id: string;
  exam_id: string;
  subject_id: string;
  student_id: string;
  marks_obtained: number | null;
  is_absent: boolean;
  remarks: string | null;
  entered_by: string;
  updated_at: string;
  created_at: string;
};

export type ExamWithRelations = Exam & {
  academic_year: Pick<AcademicYear, "id" | "name" | "is_current"> | null;
  program: Pick<Program, "id" | "name" | "code" | "total_semesters"> | null;
};

export type ExamMarkWithRelations = ExamMark & {
  subject: Pick<Subject, "id" | "code" | "name" | "credits"> | null;
  student: Pick<Student, "id" | "roll_number" | "full_name" | "batch_id"> | null;
};

export type InstitutionInvite = {
  id: string;
  institution_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  invited_by: string;
  accepted_at: string | null;
  created_at: string;
};

export type PendingInviteInfo = {
  id: string;
  institution_id: string;
  institution_name: string;
  institution_code: string;
  full_name: string;
  email: string;
  role: UserRole;
};

export type AuditLogWithActor = AuditLog & {
  actor: Pick<Profile, "id" | "full_name" | "email" | "role"> | null;
};

export type Database = {
  public: {
    Tables: {
      institutions: {
        Row: Institution;
        Insert: {
          id?: string;
          name: string;
          code: string;
          logo_url?: string | null;
          address?: string | null;
          affiliation_university?: string | null;
          settings?: InstitutionSettings;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string;
          logo_url?: string | null;
          address?: string | null;
          affiliation_university?: string | null;
          settings?: InstitutionSettings;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          institution_id: string;
          full_name: string;
          email: string;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          full_name?: string;
          email?: string;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: AuditLog;
        Insert: {
          id?: string;
          institution_id: string;
          user_id: string;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          old_data?: Json | null;
          new_data?: Json | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "audit_logs_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      academic_years: {
        Row: AcademicYear;
        Insert: {
          id?: string;
          institution_id: string;
          name: string;
          start_date: string;
          end_date: string;
          is_current?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          name?: string;
          start_date?: string;
          end_date?: string;
          is_current?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "academic_years_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      departments: {
        Row: Department;
        Insert: {
          id?: string;
          institution_id: string;
          name: string;
          code: string;
          hod_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          name?: string;
          code?: string;
          hod_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "departments_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "departments_hod_id_fkey";
            columns: ["hod_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      programs: {
        Row: Program;
        Insert: {
          id?: string;
          institution_id: string;
          department_id: string;
          name: string;
          code: string;
          duration_years: number;
          total_semesters: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          department_id?: string;
          name?: string;
          code?: string;
          duration_years?: number;
          total_semesters?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "programs_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "programs_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
        ];
      };
      batches: {
        Row: Batch;
        Insert: {
          id?: string;
          institution_id: string;
          program_id: string;
          academic_year_id: string;
          semester: number;
          section: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          program_id?: string;
          academic_year_id?: string;
          semester?: number;
          section?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "batches_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "batches_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "batches_academic_year_id_fkey";
            columns: ["academic_year_id"];
            isOneToOne: false;
            referencedRelation: "academic_years";
            referencedColumns: ["id"];
          },
        ];
      };
      students: {
        Row: Student;
        Insert: {
          id?: string;
          institution_id: string;
          profile_id?: string | null;
          batch_id?: string | null;
          roll_number: string;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          guardian_name?: string | null;
          guardian_phone?: string | null;
          admission_date?: string | null;
          status?: StudentStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          profile_id?: string | null;
          batch_id?: string | null;
          roll_number?: string;
          full_name?: string;
          email?: string | null;
          phone?: string | null;
          guardian_name?: string | null;
          guardian_phone?: string | null;
          admission_date?: string | null;
          status?: StudentStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "students_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "students_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "students_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "batches";
            referencedColumns: ["id"];
          },
        ];
      };
      faculty: {
        Row: Faculty;
        Insert: {
          id?: string;
          institution_id: string;
          profile_id?: string | null;
          department_id?: string | null;
          employee_code: string;
          full_name: string;
          email: string;
          phone?: string | null;
          designation?: string;
          joining_date?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          profile_id?: string | null;
          department_id?: string | null;
          employee_code?: string;
          full_name?: string;
          email?: string;
          phone?: string | null;
          designation?: string;
          joining_date?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "faculty_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "faculty_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "faculty_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: Subject;
        Insert: {
          id?: string;
          institution_id: string;
          program_id: string;
          semester: number;
          code: string;
          name: string;
          credits?: number;
          faculty_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          program_id?: string;
          semester?: number;
          code?: string;
          name?: string;
          credits?: number;
          faculty_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subjects_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subjects_faculty_id_fkey";
            columns: ["faculty_id"];
            isOneToOne: false;
            referencedRelation: "faculty";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_sessions: {
        Row: AttendanceSession;
        Insert: {
          id?: string;
          institution_id: string;
          batch_id: string;
          subject_id: string;
          session_date: string;
          period_number?: number;
          topic?: string | null;
          marked_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          batch_id?: string;
          subject_id?: string;
          session_date?: string;
          period_number?: number;
          topic?: string | null;
          marked_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_sessions_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "batches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_marked_by_fkey";
            columns: ["marked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_records: {
        Row: AttendanceRecord;
        Insert: {
          id?: string;
          institution_id: string;
          session_id: string;
          student_id: string;
          status: AttendanceStatus;
          remarks?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          session_id?: string;
          student_id?: string;
          status?: AttendanceStatus;
          remarks?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_records_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "attendance_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_structures: {
        Row: FeeStructure;
        Insert: {
          id?: string;
          institution_id: string;
          academic_year_id: string;
          program_id: string;
          semester: number;
          name: string;
          amount: number;
          due_date: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          academic_year_id?: string;
          program_id?: string;
          semester?: number;
          name?: string;
          amount?: number;
          due_date?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_structures_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_structures_academic_year_id_fkey";
            columns: ["academic_year_id"];
            isOneToOne: false;
            referencedRelation: "academic_years";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_structures_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_invoices: {
        Row: FeeInvoice;
        Insert: {
          id?: string;
          institution_id: string;
          student_id: string;
          fee_structure_id: string;
          invoice_number: string;
          amount_due: number;
          discount_amount?: number;
          amount_paid?: number;
          due_date: string;
          status?: FeeInvoiceStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          student_id?: string;
          fee_structure_id?: string;
          invoice_number?: string;
          amount_due?: number;
          discount_amount?: number;
          amount_paid?: number;
          due_date?: string;
          status?: FeeInvoiceStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_invoices_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_invoices_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_invoices_fee_structure_id_fkey";
            columns: ["fee_structure_id"];
            isOneToOne: false;
            referencedRelation: "fee_structures";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_payments: {
        Row: FeePayment;
        Insert: {
          id?: string;
          institution_id: string;
          invoice_id: string;
          student_id: string;
          receipt_number: string;
          amount: number;
          payment_date?: string;
          payment_method: FeePaymentMethod;
          reference_number?: string | null;
          remarks?: string | null;
          recorded_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          invoice_id?: string;
          student_id?: string;
          receipt_number?: string;
          amount?: number;
          payment_date?: string;
          payment_method?: FeePaymentMethod;
          reference_number?: string | null;
          remarks?: string | null;
          recorded_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_payments_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "fee_invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_payments_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exams: {
        Row: Exam;
        Insert: {
          id?: string;
          institution_id: string;
          academic_year_id: string;
          program_id: string;
          semester: number;
          name: string;
          exam_type: ExamType;
          max_marks: number;
          passing_marks: number;
          exam_date?: string | null;
          status?: ExamStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          academic_year_id?: string;
          program_id?: string;
          semester?: number;
          name?: string;
          exam_type?: ExamType;
          max_marks?: number;
          passing_marks?: number;
          exam_date?: string | null;
          status?: ExamStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exams_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_academic_year_id_fkey";
            columns: ["academic_year_id"];
            isOneToOne: false;
            referencedRelation: "academic_years";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_marks: {
        Row: ExamMark;
        Insert: {
          id?: string;
          institution_id: string;
          exam_id: string;
          subject_id: string;
          student_id: string;
          marks_obtained?: number | null;
          is_absent?: boolean;
          remarks?: string | null;
          entered_by: string;
          updated_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          exam_id?: string;
          subject_id?: string;
          student_id?: string;
          marks_obtained?: number | null;
          is_absent?: boolean;
          remarks?: string | null;
          entered_by?: string;
          updated_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_marks_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_marks_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_marks_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_marks_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_marks_entered_by_fkey";
            columns: ["entered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      institution_invites: {
        Row: InstitutionInvite;
        Insert: {
          id?: string;
          institution_id: string;
          email: string;
          full_name: string;
          role?: UserRole;
          invited_by: string;
          accepted_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          institution_id?: string;
          email?: string;
          full_name?: string;
          role?: UserRole;
          invited_by?: string;
          accepted_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "institution_invites_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "institution_invites_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      accept_institution_invite: {
        Args: {
          p_invite_id: string;
        };
        Returns: string;
      };
      generate_batch_invoices: {
        Args: {
          p_batch_id: string;
          p_fee_structure_id: string;
        };
        Returns: Json;
      };
      get_my_pending_invite: {
        Args: Record<PropertyKey, never>;
        Returns: Json | null;
      };
      get_user_institution_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      get_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole | null;
      };
      onboard_institution: {
        Args: {
          p_institution_name: string;
          p_institution_code: string;
          p_affiliation: string;
          p_full_name: string;
          p_phone: string;
        };
        Returns: string;
      };
      record_fee_payment: {
        Args: {
          p_invoice_id: string;
          p_amount: number;
          p_payment_date: string;
          p_payment_method: string;
          p_reference_number: string | null;
          p_remarks: string | null;
        };
        Returns: Json;
      };
      save_attendance_session: {
        Args: {
          p_batch_id: string;
          p_subject_id: string;
          p_session_date: string;
          p_period_number: number;
          p_topic: string | null;
          p_records: Json;
        };
        Returns: Json;
      };
      save_exam_marks: {
        Args: {
          p_exam_id: string;
          p_subject_id: string;
          p_batch_id: string;
          p_entries: Json;
        };
        Returns: Json;
      };
      set_current_academic_year: {
        Args: {
          p_academic_year_id: string;
        };
        Returns: AcademicYear;
      };
    };
    Enums: {
      user_role: UserRole;
    };
    CompositeTypes: Record<string, never>;
  };
};
