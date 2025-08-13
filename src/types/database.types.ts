/**
 * Database type definitions
 * Placeholder for Supabase generated types
 */

export interface Database {
  public: {
    Tables: {
      clients: {
        Row: {
          id: string;
          email: string;
          company_name: string;
          api_key?: string;
          webhook_url?: string;
          webhook_secret?: string;
          custom_fields?: Record<string, any>;
          google_sheet_id?: string;
          google_sheet_range?: string;
          agentmail_inbox?: string;
          enabled_document_types?: string[];
          document_preferences?: Record<string, any>;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['clients']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['clients']['Insert']>;
      };
      emails: {
        Row: {
          id: string;
          client_id: string;
          sender: string;
          recipient: string;
          subject: string;
          body: string;
          thread_id?: string;
          thread_subject?: string;
          attachments?: any[];
          invoices?: any[];
          processed_at?: string;
          processing_status: 'pending' | 'processing' | 'completed' | 'failed';
          error_message?: string;
          agentmail_thread_id?: string;
          agentmail_message_id?: string;
          document_types?: string[];
          document_count?: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['emails']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['emails']['Insert']>;
      };
      invoices: {
        Row: {
          id: string;
          email_id: string;
          filename: string;
          data: Record<string, any>;
          confidence: number;
          confidence_explanation?: string;
          exported_to_sheets?: boolean;
          sheet_row_number?: number;
          document_type?: string;
          reference_number?: string;
          document_date?: string;
          parties?: Record<string, any>;
          metadata?: Record<string, any>;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['invoices']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['invoices']['Insert']>;
      };
      processing_logs: {
        Row: {
          id: string;
          email_id: string;
          event_type: string;
          details?: Record<string, any>;
          timestamp: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['processing_logs']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['processing_logs']['Insert']>;
      };
      document_schemas: {
        Row: {
          id: string;
          document_type: string;
          display_name: string;
          icon?: string;
          color?: string;
          extraction_schema: Record<string, any>;
          validation_rules?: Record<string, any>;
          ui_config?: Record<string, any>;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['document_schemas']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['document_schemas']['Insert']>;
      };
    };
  };
}