import { supabase } from '../utils/supabaseServer.js';

/**
 * Log processing events to database for real-time monitoring
 */
export const logProcessingEvent = async (emailId, eventType, message, details = {}) => {
  try {
    const { data, error } = await supabase
      .from('processing_logs')
      .insert({
        email_id: emailId,
        event_type: eventType,
        message: message,
        details: details,
        created_at: new Date().toISOString()
      });
    
    if (error) {
      console.error('Failed to log event:', error);
    }
    
    // Also log to console for debugging
    console.log(`[${eventType}] ${message}`, details);
    
    return data;
  } catch (err) {
    console.error('Error in logging service:', err);
  }
};

/**
 * Event types for consistent logging
 */
export const EventTypes = {
  EMAIL_RECEIVED: 'email_received',
  PROCESSING_STARTED: 'processing_started',
  ATTACHMENT_FETCHED: 'attachment_fetched',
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
};

export default {
  logProcessingEvent,
  EventTypes
};