export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          alert_15m_sent: boolean
          created_at: string
          followup_date: string | null
          followup_sent: boolean
          id: string
          patient_id: number | null
          patient_name: string
          queue_date: string
          status: string
          token_number: number
          updated_at: string
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          alert_15m_sent?: boolean
          created_at?: string
          followup_date?: string | null
          followup_sent?: boolean
          id?: string
          patient_id?: number | null
          patient_name: string
          queue_date?: string
          status?: string
          token_number: number
          updated_at?: string
          whatsapp_number: string
        }
        Update: {
          alert_15m_sent?: boolean
          created_at?: string
          followup_date?: string | null
          followup_sent?: boolean
          id?: string
          patient_id?: number | null
          patient_name?: string
          queue_date?: string
          status?: string
          token_number?: number
          updated_at?: string
          whatsapp_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_setup: {
        Row: {
          address: string
          appointment_no: string
          doctor_qualification: string
          facebook: string
          id: number
          logo_url: string
          page_subtitle: string
          page_title: string
          registration_no: string
          registration_number: string
          twitter: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          appointment_no?: string
          doctor_qualification?: string
          facebook?: string
          id?: number
          logo_url?: string
          page_subtitle?: string
          page_title?: string
          registration_no?: string
          registration_number?: string
          twitter?: string
          updated_at?: string
        }
        Update: {
          address?: string
          appointment_no?: string
          doctor_qualification?: string
          facebook?: string
          id?: number
          logo_url?: string
          page_subtitle?: string
          page_title?: string
          registration_no?: string
          registration_number?: string
          twitter?: string
          updated_at?: string
        }
        Relationships: []
      }
      clinic_status: {
        Row: {
          active_token: number
          avg_minutes_per_patient: number
          id: number
          queue_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_token?: number
          avg_minutes_per_patient?: number
          id?: number
          queue_date?: string
          updated_at?: string
        }
        Update: {
          active_token?: number
          avg_minutes_per_patient?: number
          id?: number
          queue_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      labs: {
        Row: {
          created_at: string
          id: string
          lab: string
          patient_id: number
          result: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lab: string
          patient_id: number
          result?: string
        }
        Update: {
          created_at?: string
          id?: string
          lab?: string
          patient_id?: number
          result?: string
        }
        Relationships: [
          {
            foreignKeyName: "labs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_visits: {
        Row: {
          chief_complaints: string
          created_at: string
          id: string
          interval_history: string
          lab_notes: string
          mse_data: NonNullable<Json>
          next_followup_date: string | null
          patient_id: number
          prescriptions: NonNullable<Json>
          primary_diagnosis: string
          risk_flag: string
          secondary_diagnosis: string
          visit_date: string
          visit_type: string
        }
        ComputedFields: never
        Insert: {
          chief_complaints?: string
          created_at?: string
          id?: string
          interval_history?: string
          lab_notes?: string
          mse_data?: NonNullable<Json>
          next_followup_date?: string | null
          patient_id: number
          prescriptions?: NonNullable<Json>
          primary_diagnosis?: string
          risk_flag?: string
          secondary_diagnosis?: string
          visit_date?: string
          visit_type?: string
        }
        Update: {
          chief_complaints?: string
          created_at?: string
          id?: string
          interval_history?: string
          lab_notes?: string
          mse_data?: NonNullable<Json>
          next_followup_date?: string | null
          patient_id?: number
          prescriptions?: NonNullable<Json>
          primary_diagnosis?: string
          risk_flag?: string
          secondary_diagnosis?: string
          visit_date?: string
          visit_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string
          age: number | null
          cell_no: string
          clinical_data: string
          created_at: string
          district: string
          gender: string
          history_reliability: string
          id: number
          informant_name: string
          informant_phone: string
          informant_relation: string
          marital_status: string
          mental_status_exam: NonNullable<Json>
          next_followup_date: string | null
          nominated_representative: string
          occupation: string
          patient_name: string
          primary_diagnosis: string
          risk_flag: string
          secondary_diagnosis: string
          updated_at: string
          visit_date: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          age?: number | null
          cell_no?: string
          clinical_data?: string
          created_at?: string
          district?: string
          gender?: string
          history_reliability?: string
          id?: number
          informant_name?: string
          informant_phone?: string
          informant_relation?: string
          marital_status?: string
          mental_status_exam?: NonNullable<Json>
          next_followup_date?: string | null
          nominated_representative?: string
          occupation?: string
          patient_name: string
          primary_diagnosis?: string
          risk_flag?: string
          secondary_diagnosis?: string
          updated_at?: string
          visit_date?: string
        }
        Update: {
          address?: string
          age?: number | null
          cell_no?: string
          clinical_data?: string
          created_at?: string
          district?: string
          gender?: string
          history_reliability?: string
          id?: number
          informant_name?: string
          informant_phone?: string
          informant_relation?: string
          marital_status?: string
          mental_status_exam?: NonNullable<Json>
          next_followup_date?: string | null
          nominated_representative?: string
          occupation?: string
          patient_name?: string
          primary_diagnosis?: string
          risk_flag?: string
          secondary_diagnosis?: string
          updated_at?: string
          visit_date?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          created_at: string
          dosage: string
          dosing_frequency: string
          duration: string
          grammage: string
          id: string
          meal_timing: string
          patient_id: number
          prescription: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dosage?: string
          dosing_frequency?: string
          duration?: string
          grammage?: string
          id?: string
          meal_timing?: string
          patient_id: number
          prescription: string
        }
        Update: {
          created_at?: string
          dosage?: string
          dosing_frequency?: string
          duration?: string
          grammage?: string
          id?: string
          meal_timing?: string
          patient_id?: number
          prescription?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_outbound_messages: {
        Row: {
          appointment_id: string | null
          created_at: string
          delivered_at: string | null
          error_message: string | null
          failed_at: string | null
          id: string
          message_body: string
          message_type: string
          provider_errors: Json | null
          provider_message_id: string | null
          read_at: string | null
          recipient_phone: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          message_body: string
          message_type: string
          provider_errors?: Json | null
          provider_message_id?: string | null
          read_at?: string | null
          recipient_phone: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          message_body?: string
          message_type?: string
          provider_errors?: Json | null
          provider_message_id?: string | null
          read_at?: string | null
          recipient_phone?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbound_messages_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_events: {
        Row: {
          attempt_count: number
          delivery_id: string
          event: string
          id: string
          next_retry_at: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          delivery_id: string
          event: string
          id?: string
          next_retry_at?: string | null
          payload: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          attempt_count?: number
          delivery_id?: string
          event?: string
          id?: string
          next_retry_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      book_clinic_token: {
        Args: {
          _patient_name: string
          _queue_date?: string
          _whatsapp_number: string
        }
        Returns: {
          active_token: number
          appointment_id: string
          avg_minutes_per_patient: number
          patients_ahead: number
          queue_date: string
          token_number: number
        }[]
      }
      get_clinic_branding: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          appointment_no: string
          logo_url: string
          page_subtitle: string
          page_title: string
        }[]
      }
      get_district_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          district: string
          female_count: number
          male_count: number
          other_count: number
          total_count: number
        }[]
      }
      get_followup_summary: {
        Args: { target_date: string }
        Returns: {
          due_today: number
          overdue: number
        }[]
      }
      get_live_queue_summary: {
        Args: { _queue_date?: string }
        Returns: {
          active_token: number
          avg_minutes_per_patient: number
          queue_date: string
          total_tokens: number
          updated_at: string
          waiting_count: number
        }[]
      }
      get_month_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          female_count: number
          male_count: number
          other_count: number
          total_count: number
          visit_month: number
          visit_year: number
        }[]
      }
      get_patient_lookup_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_patients_by_date: {
        Args: { end_date?: string; start_date?: string }
        Returns: {
          total_patients: number
          visit_date: string
        }[]
      }
      get_queue_ticket_status: {
        Args: { _queue_date: string; _token_number: number }
        Returns: {
          active_token: number
          avg_minutes_per_patient: number
          patients_ahead: number
          status: string
          token_number: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_clinic_staff: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "staff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff"],
    },
  },
} as const
