import { supabase } from '../utils/supabaseServer.js';
import { logger } from './logger.js';

/**
 * Event types for consistent logging
 */
export const EventTypes = {
  EMAIL_RECEIVED: 'email_received',
  PROCESSING_STARTED: 'processing_started',
  ATTACHMENT_FETCHED: 'attachment_fetched',
  ATTACHMENT_RECEIVED: 'attachment_received',
  PDF_DETECTED: 'pdf_detected',
  AI_PROCESSING_STARTED: 'ai_processing_started',
  AI_PROCESSING_COMPLETED: 'ai_processing_completed',
  MULTIPLE_INVOICES_DETECTED: 'multiple_invoices_detected',
  INVOICE_SAVED: 'invoice_saved',
  PROCESSING_COMPLETED: 'processing_completed',
  PROCESSING_FAILED: 'processing_failed',
  DUPLICATE_DETECTED: 'duplicate_detected',
  WEBHOOK_RECEIVED: 'webhook_received',
  POLLING_CHECK: 'polling_check'
} as const;

export type EventType = typeof EventTypes[keyof typeof EventTypes];

interface ProcessingLog {
  email_id: string;
  event_type: EventType;
  message: string;
  details?: Record<string, any>;
  created_at: string;
}

/**
 * Log processing events to database for real-time monitoring
 */
export const logProcessingEvent = async (
  emailId: string, 
  eventType: EventType, 
  message: string, 
  details: Record<string, any> = {}
): Promise<any> => {
  try {
    const { data, error } = await supabase
      .from('processing_logs')
      .insert({
        email_id: emailId,
        event_type: eventType,
        message: message,
        details: details,
        created_at: new Date().toISOString()
      } as ProcessingLog);
    
    if (error) {
      logger.error('Failed to log event:', error);
    }
    
    // Also log to console for debugging
    console.log(`[${eventType}] ${message}`, details);
    
    return data;
  } catch (err) {
    logger.error('Error in logging service:', err);
  }
};

export default {
  logProcessingEvent,
  EventTypes
};