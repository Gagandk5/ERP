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

export interface InstitutionSettings {
  min_attendance_percentage?: number;
  [key: string]: Json | undefined;
}

export interface Institution {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
  address: string | null;
  affiliation_university: string | null;
  settings: InstitutionSettings;
  created_at: string;
}

export interface Profile {
  id: string;
  institution_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  institution_id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_data: Json | null;
  new_data: Json | null;
  created_at: string;
}

export interface Database {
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
        Update: never;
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
    };
    Views: Record<string, never>;
    Functions: {
      get_user_institution_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      get_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole | null;
      };
    };
    Enums: {
      user_role: UserRole;
    };
    CompositeTypes: Record<string, never>;
  };
}
