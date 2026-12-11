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
      allocations: {
        Row: {
          acknowledged_at: string | null
          asset_id: string
          assigned_at: string
          assigned_by: string | null
          condition_on_assign: string
          condition_on_return: string | null
          created_at: string
          employee_id: string
          expected_return_date: string | null
          id: string
          notes: string | null
          return_notes: string | null
          returned_at: string | null
          returned_to: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          asset_id: string
          assigned_at?: string
          assigned_by?: string | null
          condition_on_assign?: string
          condition_on_return?: string | null
          created_at?: string
          employee_id: string
          expected_return_date?: string | null
          id?: string
          notes?: string | null
          return_notes?: string | null
          returned_at?: string | null
          returned_to?: string | null
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          asset_id?: string
          assigned_at?: string
          assigned_by?: string | null
          condition_on_assign?: string
          condition_on_return?: string | null
          created_at?: string
          employee_id?: string
          expected_return_date?: string | null
          id?: string
          notes?: string | null
          return_notes?: string | null
          returned_at?: string | null
          returned_to?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "allocations_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "allocations_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets_with_value"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "allocations_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "allocations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "allocations_returned_to_fkey"
            columns: ["returned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assets: {
        Row: {
          asset_tag: string
          category_id: string
          condition: string
          created_at: string
          created_by: string | null
          currency: string
          current_assignee_id: string | null
          department_id: string | null
          description: string | null
          id: string
          image_url: string | null
          invoice_number: string | null
          location_id: string | null
          manufacturer: string | null
          model: string | null
          name: string
          notes: string | null
          previous_status: Database["public"]["Enums"]["asset_status"] | null
          purchase_cost: number
          purchase_date: string
          qr_code: string | null
          salvage_value: number
          serial_number: string | null
          specs: NonNullable<Json>
          status: Database["public"]["Enums"]["asset_status"]
          updated_at: string
          useful_life_months: number
          vendor: string | null
          warranty_expiry: string | null
        }
        ComputedFields: never
        Insert: {
          asset_tag: string
          category_id: string
          condition?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          current_assignee_id?: string | null
          department_id?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          invoice_number?: string | null
          location_id?: string | null
          manufacturer?: string | null
          model?: string | null
          name: string
          notes?: string | null
          previous_status?: Database["public"]["Enums"]["asset_status"] | null
          purchase_cost: number
          purchase_date: string
          qr_code?: string | null
          salvage_value?: number
          serial_number?: string | null
          specs?: NonNullable<Json>
          status?: Database["public"]["Enums"]["asset_status"]
          updated_at?: string
          useful_life_months?: number
          vendor?: string | null
          warranty_expiry?: string | null
        }
        Update: {
          asset_tag?: string
          category_id?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          current_assignee_id?: string | null
          department_id?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          invoice_number?: string | null
          location_id?: string | null
          manufacturer?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          previous_status?: Database["public"]["Enums"]["asset_status"] | null
          purchase_cost?: number
          purchase_date?: string
          qr_code?: string | null
          salvage_value?: number
          serial_number?: string | null
          specs?: NonNullable<Json>
          status?: Database["public"]["Enums"]["asset_status"]
          updated_at?: string
          useful_life_months?: number
          vendor?: string | null
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_current_assignee_id_fkey"
            columns: ["current_assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          changed_fields: string[] | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          changed_fields?: string[] | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_fields?: string[] | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          code: string
          created_at: string
          default_salvage_percent: number
          default_useful_life_months: number | null
          description: string | null
          icon: string | null
          id: string
          name: string
          updated_at: string
          useful_life_years: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          default_salvage_percent?: number
          default_useful_life_months?: never
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          updated_at?: string
          useful_life_years?: number
        }
        Update: {
          code?: string
          created_at?: string
          default_salvage_percent?: number
          default_useful_life_months?: never
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          updated_at?: string
          useful_life_years?: number
        }
        Relationships: []
      }
      departments: {
        Row: {
          budget: number
          code: string
          created_at: string
          currency: string
          description: string | null
          id: string
          manager_id: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget?: number
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          manager_id?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          budget?: number
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          manager_id?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address: string | null
          building: string | null
          city: string | null
          code: string
          country: string
          created_at: string
          floor: string | null
          id: string
          name: string
          room: string | null
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          building?: string | null
          city?: string | null
          code: string
          country?: string
          created_at?: string
          floor?: string | null
          id?: string
          name: string
          room?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          building?: string | null
          city?: string | null
          code?: string
          country?: string
          created_at?: string
          floor?: string | null
          id?: string
          name?: string
          room?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      maintenance_schedules: {
        Row: {
          asset_id: string
          assigned_to: string | null
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          estimated_cost: number | null
          frequency_days: number
          id: string
          is_active: boolean
          last_performed_at: string | null
          next_due_date: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          estimated_cost?: number | null
          frequency_days: number
          id?: string
          is_active?: boolean
          last_performed_at?: string | null
          next_due_date: string
          title: string
          updated_at?: string
        }
        Update: {
          asset_id?: string
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          estimated_cost?: number | null
          frequency_days?: number
          id?: string
          is_active?: boolean
          last_performed_at?: string | null
          next_due_date?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_schedules_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_schedules_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets_with_value"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_schedules_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_tickets: {
        Row: {
          actual_cost: number | null
          asset_id: string
          assigned_to: string | null
          closed_at: string | null
          created_at: string
          currency: string
          description: string
          due_date: string | null
          estimated_cost: number | null
          id: string
          issue_type: string | null
          opened_at: string
          photo_url: string | null
          priority: Database["public"]["Enums"]["ticket_priority"]
          reported_by: string
          resolution_notes: string | null
          resolved_at: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          title: string
          updated_at: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          actual_cost?: number | null
          asset_id: string
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          currency?: string
          description: string
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          issue_type?: string | null
          opened_at?: string
          photo_url?: string | null
          priority?: Database["public"]["Enums"]["ticket_priority"]
          reported_by: string
          resolution_notes?: string | null
          resolved_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_number?: string
          title: string
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          actual_cost?: number | null
          asset_id?: string
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          currency?: string
          description?: string
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          issue_type?: string | null
          opened_at?: string
          photo_url?: string | null
          priority?: Database["public"]["Enums"]["ticket_priority"]
          reported_by?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_number?: string
          title?: string
          updated_at?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_tickets_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets_with_value"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          link: string | null
          message: string
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          message: string
          read_at?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          department_id: string | null
          email: string
          employee_code: string | null
          full_name: string
          id: string
          is_active: boolean
          job_title: string | null
          location_id: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          department_id?: string | null
          email: string
          employee_code?: string | null
          full_name: string
          id: string
          is_active?: boolean
          job_title?: string | null
          location_id?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          department_id?: string | null
          email?: string
          employee_code?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          job_title?: string | null
          location_id?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          asset_id: string | null
          category_id: string | null
          created_at: string
          department_id: string | null
          fulfilled_at: string | null
          id: string
          justification: string
          needed_by: string | null
          priority: Database["public"]["Enums"]["ticket_priority"]
          request_number: string
          request_type: string
          requester_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          category_id?: string | null
          created_at?: string
          department_id?: string | null
          fulfilled_at?: string | null
          id?: string
          justification: string
          needed_by?: string | null
          priority?: Database["public"]["Enums"]["ticket_priority"]
          request_number?: string
          request_type?: string
          requester_id: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          title: string
          updated_at?: string
        }
        Update: {
          asset_id?: string | null
          category_id?: string | null
          created_at?: string
          department_id?: string | null
          fulfilled_at?: string | null
          id?: string
          justification?: string
          needed_by?: string | null
          priority?: Database["public"]["Enums"]["ticket_priority"]
          request_number?: string
          request_type?: string
          requester_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets_with_value"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      asset_risk_scores: {
        Row: {
          age_ratio: number | null
          asset_id: string | null
          asset_tag: string | null
          category_code: string | null
          condition_score: number | null
          current_assignee_id: string | null
          department_id: string | null
          handovers: number | null
          name: string | null
          repairs_6m: number | null
          repairs_total: number | null
          risk_level: string | null
          risk_percent: number | null
          status: Database["public"]["Enums"]["asset_status"] | null
          top_reasons: string[] | null
          warranty_expired: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "assets_current_assignee_id_fkey"
            columns: ["current_assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      assets_with_value: {
        Row: {
          accumulated_depreciation: number | null
          asset_tag: string | null
          assignee_email: string | null
          assignee_name: string | null
          category_id: string | null
          category_name: string | null
          category_useful_life_years: number | null
          condition: string | null
          created_at: string | null
          created_by: string | null
          currency: string | null
          current_assignee_id: string | null
          current_value: number | null
          department_id: string | null
          department_name: string | null
          depreciation_percent: number | null
          description: string | null
          id: string | null
          image_url: string | null
          invoice_number: string | null
          is_fully_depreciated: boolean | null
          location_id: string | null
          location_name: string | null
          manufacturer: string | null
          model: string | null
          monthly_depreciation: number | null
          months_in_service: number | null
          name: string | null
          notes: string | null
          previous_status: Database["public"]["Enums"]["asset_status"] | null
          purchase_cost: number | null
          purchase_date: string | null
          qr_code: string | null
          repair_count: number | null
          salvage_value: number | null
          serial_number: string | null
          specs: Json | null
          status: Database["public"]["Enums"]["asset_status"] | null
          updated_at: string | null
          useful_life_months: number | null
          useful_life_years: number | null
          vendor: string | null
          warranty_days_remaining: number | null
          warranty_expiry: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "assets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_current_assignee_id_fkey"
            columns: ["current_assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      assign_asset: {
        Args: {
          asset_id: string
          condition?: string
          employee_id: string
          expected_return?: string
          notes?: string
        }
        Returns: {
          acknowledged_at: string | null
          asset_id: string
          assigned_at: string
          assigned_by: string | null
          condition_on_assign: string
          condition_on_return: string | null
          created_at: string
          employee_id: string
          expected_return_date: string | null
          id: string
          notes: string | null
          return_notes: string | null
          returned_at: string | null
          returned_to: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generate_next_asset_tag: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      lookup_asset_by_tag: { Args: { p_tag: string }; Returns: Json }
      return_asset: {
        Args: { asset_id: string; condition?: string; notes?: string }
        Returns: {
          acknowledged_at: string | null
          asset_id: string
          assigned_at: string
          assigned_by: string | null
          condition_on_assign: string
          condition_on_return: string | null
          created_at: string
          employee_id: string
          expected_return_date: string | null
          id: string
          notes: string | null
          return_notes: string | null
          returned_at: string | null
          returned_to: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      run_readonly_ai_query: { Args: { sql_query: string }; Returns: Json }
      transfer_asset: {
        Args: {
          asset_id: string
          condition?: string
          expected_return?: string
          new_employee_id: string
          notes?: string
        }
        Returns: {
          acknowledged_at: string | null
          asset_id: string
          assigned_at: string
          assigned_by: string | null
          condition_on_assign: string
          condition_on_return: string | null
          created_at: string
          employee_id: string
          expected_return_date: string | null
          id: string
          notes: string | null
          return_notes: string | null
          returned_at: string | null
          returned_to: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      asset_status:
        | "available"
        | "assigned"
        | "under_maintenance"
        | "retired"
        | "lost"
        | "disposed"
      request_status:
        | "pending"
        | "approved"
        | "rejected"
        | "fulfilled"
        | "cancelled"
      ticket_priority: "low" | "medium" | "high" | "critical"
      ticket_status:
        | "open"
        | "in_progress"
        | "waiting_parts"
        | "resolved"
        | "closed"
      user_role: "admin" | "manager" | "technician" | "employee"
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
      asset_status: [
        "available",
        "assigned",
        "under_maintenance",
        "retired",
        "lost",
        "disposed",
      ],
      request_status: [
        "pending",
        "approved",
        "rejected",
        "fulfilled",
        "cancelled",
      ],
      ticket_priority: ["low", "medium", "high", "critical"],
      ticket_status: [
        "open",
        "in_progress",
        "waiting_parts",
        "resolved",
        "closed",
      ],
      user_role: ["admin", "manager", "technician", "employee"],
    },
  },
} as const
