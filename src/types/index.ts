import React from 'react';

// Database Types
export interface Client {
  id: string;
  email: string;
  company_name: string;
  agentmail_inbox: string;
  google_sheet_id?: string;
  created_at: string;
  updated_at?: string;
}

export interface ProcessedEmail {
  id: string;
  client_id: string;
  email_subject: string;
  email_from: string;
  email_body?: string;
  email_date?: string;
  attachment_url?: string;
  attachment_filename?: string;
  attachment_count?: number;
  email_message_id?: string;
  extracted_data?: ExtractedData | null;
  processing_status: ProcessingStatus;
  confidence_score?: number;
  confidence_explanation?: string;
  error_message?: string;
  created_at: string;
  updated_at?: string;
  clients?: Client;
  // Extended fields for invoice data display
  vendor?: string;
  total?: number;
  currency?: string;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  account_number?: string;
  bank?: string;
  sort_code?: string;
  swift_code?: string;
  description?: string;
}

export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'reprocessing';

// Line Item Types
export interface InvoiceItem {
  description?: string;
  quantity?: number;
  unit_price?: number;
  amount?: number;
  [key: string]: any;
}

// Invoice Data Types
export interface ExtractedData {
  data?: InvoiceData;
  error?: string;
  multiple_invoices?: boolean;
  confidence_score?: number;
  processing_method?: string;
  // Direct properties for backward compatibility
  vendor?: string;
  invoice_number?: string;
  date?: string;
  due_date?: string;
  total?: number | string;
  tax?: number | string;
  category?: string;
  payment_terms?: string;
  line_items?: InvoiceItem[];
  invoice_items?: InvoiceItem[];
  invoice_count?: number;
}

export interface InvoiceData {
  vendor?: string;
  vendor_name?: string;
  total?: number;
  total_amount?: number;
  invoice_number?: string;
  invoice_date?: string;
  date?: string;
  due_date?: string;
  currency?: string;
  description?: string;
  vat_amount?: number;
  net_amount?: number;
  tax_amount?: number;
  custom_fields?: Record<string, any>;
  line_items?: LineItem[];
  vendor_address?: string;
  customer_address?: string;
  po_number?: string;
  reference?: string;
}

export interface LineItem {
  description: string;
  quantity?: number;
  unit_price?: number;
  total?: number;
  tax_rate?: number;
  tax_amount?: number;
}

// Frontend Invoice Type (transformed for display)
export interface Invoice {
  id: string;
  email_id: string;
  client_id: string;
  client_name?: string;
  vendor: string;
  total: number;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  currency?: string;
  description?: string;
  confidence_score?: number;
  processing_status: ProcessingStatus;
  created_at: string;
  email_subject?: string;
  email_from?: string;
  attachment_filename?: string;
  custom_fields?: Record<string, any>;
}

// API Response Types
export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total?: number;
  page?: number;
  limit?: number;
}

// Statistics Types
export interface InvoiceStats {
  total_count: number;
  total_amount: number;
  this_month_count: number;
  this_month_amount: number;
  pending_count: number;
  failed_count: number;
  average_processing_time?: number;
  top_vendors?: VendorStat[];
}

export interface VendorStat {
  vendor: string;
  count: number;
  total_amount: number;
}

// Authentication Types
export interface User {
  id: string;
  email: string;
  client_id?: string;
}

export interface AuthResponse {
  user?: User;
  token?: string;
  client?: Client;
  error?: string;
}

// Email Processing Types
export interface EmailData {
  subject: string;
  from: string;
  body?: string;
  date?: string;
  attachments?: EmailAttachment[];
}

export interface EmailAttachment {
  filename: string;
  content?: Buffer | string;
  contentType?: string;
  url?: string;
  size?: number;
}

// Agentmail Types
export interface AgentmailEmail {
  id: string;
  subject: string;
  from: {
    email: string;
    name?: string;
  };
  to: {
    email: string;
    name?: string;
  }[];
  date: string;
  body: {
    text?: string;
    html?: string;
  };
  attachments?: AgentmailAttachment[];
}

export interface AgentmailAttachment {
  filename: string;
  contentType: string;
  content: string; // base64
  size: number;
}

// Google Sheets Types
export interface GoogleSheetsConfig {
  spreadsheet_id: string;
  sheet_name?: string;
  column_mappings?: Record<string, string>;
}

// File Processing Types
export interface FileProcessingResult {
  success: boolean;
  data?: InvoiceData | InvoiceData[];
  error?: string;
  confidence_score?: number;
  processing_method?: string;
  file_info?: {
    filename: string;
    size: number;
    type: string;
  };
}

// Logging Types
export interface LogEntry {
  id: string;
  client_id: string;
  email_id?: string;
  event_type: EventType;
  message: string;
  details?: Record<string, any>;
  created_at: string;
}

export type EventType = 
  | 'email_received'
  | 'processing_started'
  | 'processing_completed'
  | 'processing_failed'
  | 'extraction_completed'
  | 'google_sheets_updated'
  | 'error'
  | 'warning'
  | 'info';

// Settings Types
export interface Settings {
  id?: string;
  client_id: string;
  google_sheet_id?: string;
  ai_provider?: 'mistral' | 'openai' | 'anthropic';
  confidence_threshold?: number;
  auto_process?: boolean;
  custom_fields?: CustomField[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomField {
  id: string;
  name: string;
  type: 'text' | 'number' | 'date' | 'boolean';
  enabled: boolean;
  required?: boolean;
  default_value?: any;
  validation_pattern?: string;
}

// Filter and Search Types
export interface InvoiceFilters {
  status?: ProcessingStatus;
  timeFrame?: TimeFrame;
  startDate?: Date;
  endDate?: Date;
  vendor?: string;
  minAmount?: number;
  maxAmount?: number;
  currency?: string;
}

export type TimeFrame = 
  | 'all'
  | 'today'
  | 'yesterday'
  | 'this-week'
  | 'last-week'
  | 'this-month'
  | 'last-month'
  | 'last-3-months'
  | 'last-6-months'
  | 'this-year'
  | 'custom'
  | 'month';

// Component Props Types
export interface TableColumn {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  align?: 'left' | 'center' | 'right';
  render?: (value: any, row: any) => React.ReactNode;
}

export interface StatsCardProps {
  title: string;
  value: string | number;
  icon: React.ComponentType<any>;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

// Error Types
export interface ErrorDetails {
  code?: string;
  message: string;
  details?: Record<string, any>;
  timestamp?: string;
}

// Webhook Types
export interface WebhookData {
  type: 'email_received';
  email: AgentmailEmail;
  inbox: string;
}

// Currency Types
export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

// Export Types
export interface ExportOptions {
  format: 'csv' | 'xlsx' | 'json';
  dateRange?: {
    start: Date;
    end: Date;
  };
  filters?: InvoiceFilters;
  columns?: string[];
}