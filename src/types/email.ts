// Email Processing Types

export interface EmailAttachment {
  filename: string;
  mimetype: string;
  buffer: Buffer;
  size?: number;
  fromZip?: string; // If extracted from ZIP
}

export interface EmailData {
  subject: string;
  from: string;
  to?: string | { email: string }[];
  messageId?: string;
  message_id?: string;
  thread_id?: string;
  body?: string;
  attachments?: EmailAttachment[];
  inbox_id?: string;
}

export interface ProcessedEmail {
  id: string;
  client_id: string;
  email_subject: string;
  thread_subject: string;
  email_from: string;
  email_message_id?: string;
  email_thread_id?: string;
  email_body?: string;
  attachments?: any[];
  extracted_data?: ExtractedData;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed' | 'reprocessing';
  confidence_score?: number;
  confidence_explanation?: string;
  error_message?: string;
  processed_at?: string;
  
  // Invoice fields
  vendor?: string;
  total?: number;
  currency?: string;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  description?: string;
  account_number?: string;
  bank?: string;
  sort_code?: string;
  swift_code?: string;
  country?: string;
  customer_name?: string;
  customer_address?: string;
  
  created_at?: string;
  updated_at?: string;
}

export interface ExtractedData {
  data?: InvoiceData;
  confidence: number;
  confidence_explanation?: string;
  confidence_issues?: string[];
  multiple_invoices?: boolean;
  invoice_count?: number;
  invoices?: ProcessedInvoice[];
  no_invoices_found?: boolean;
  model?: string;
  method?: string;
}

export interface InvoiceData {
  vendor?: string;
  vendor_name?: string;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  total?: number;
  total_amount?: number;
  currency?: string;
  tax?: number;
  subtotal?: number;
  line_items?: LineItem[];
  payment_terms?: string;
  description?: string;
  
  // Banking fields
  bank_account_number?: string;
  account_number?: string;
  bank_name?: string;
  bank?: string;
  sort_code?: string;
  swift_code?: string;
  
  // Customer fields
  customer_name?: string;
  customer_address?: string;
  customer_reference?: string;
  
  // Additional fields
  country?: string;
  custom_fields?: Record<string, any>;
}

export interface LineItem {
  description: string;
  quantity?: number;
  unit_price?: number;
  rate?: number;
  total?: number;
  amount?: number;
}

export interface ProcessedInvoice {
  filename: string;
  data: InvoiceData;
  confidence: number;
  confidence_explanation?: string;
  confidence_issues?: string[];
}

export interface Client {
  id: string;
  company_name: string;
  email: string;
  agentmail_inbox: string;
  google_sheet_id?: string;
  sheet_settings?: any;
  custom_fields?: CustomField[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomField {
  id: string;
  name: string;
  description?: string;
  type: 'text' | 'number' | 'date' | 'currency' | 'boolean';
  required?: boolean;
  enabled?: boolean;
}

export interface AIConfig {
  id?: string;
  client_id: string;
  confidence_threshold?: number;
  custom_extraction_rules?: Record<string, string>;
  custom_fields?: CustomField[];
}

export interface ProcessingUsage {
  ocrPages: number;
  ocrCost: number;
  extractionTokens: number;
  extractionCost: number;
  totalCost: number;
}

export interface ProcessingResult {
  success: boolean;
  invoices?: ProcessedInvoice[];
  usage?: ProcessingUsage;
  error?: string;
  processingTime?: number;
  pageCount?: number;
}