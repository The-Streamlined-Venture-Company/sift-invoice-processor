/**
 * Logging Types
 */

export enum EventTypes {
  // Email Events
  EMAIL_RECEIVED = 'email_received',
  ATTACHMENT_RECEIVED = 'attachment_received',
  
  // Processing Events
  PROCESSING_STARTED = 'processing_started',
  PROCESSING_COMPLETED = 'processing_completed',
  PROCESSING_FAILED = 'processing_failed',
  
  // AI Events
  AI_PROCESSING_STARTED = 'ai_processing_started',
  AI_PROCESSING_COMPLETED = 'ai_processing_completed',
  
  // Detection Events
  PDF_DETECTED = 'pdf_detected',
  MULTIPLE_INVOICES_DETECTED = 'multiple_invoices_detected',
  
  // Error Events
  ERROR = 'error',
  WARNING = 'warning',
  
  // System Events
  SYSTEM_INFO = 'system_info',
  CONFIG_LOADED = 'config_loaded'
}

export interface LogEvent {
  id?: string;
  email_id: string;
  event_type: EventTypes;
  event_description: string;
  event_data?: any;
  created_at?: string;
}

export interface LoggingConfig {
  enableConsoleLog: boolean;
  enableDatabaseLog: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}