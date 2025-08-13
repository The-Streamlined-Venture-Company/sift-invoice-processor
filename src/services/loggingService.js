/**
 * Logging Service
 * Provides structured logging for the application
 */

import { supabase } from '../utils/supabaseServer.js';
import { EventTypes, LogEvent, LoggingConfig } from '../types/logging';
import { Config } from '../config/config.service';

class LoggingService {
  private static config: LoggingConfig = {
    enableConsoleLog: Config.isDevelopment(),
    enableDatabaseLog: true,
    logLevel: Config.isDevelopment() ? 'debug' : 'info'
  };

  /**
   * Log a processing event
   */
  static async logProcessingEvent(
    emailId: string,
    eventType: EventTypes,
    description: string,
    data?: any
  ): Promise<void> {
    try {
      // Console logging
      if (this.config.enableConsoleLog) {
        const emoji = this.getEventEmoji(eventType);
        console.log(`${emoji} [${eventType}] ${description}`);
        if (data && Object.keys(data).length > 0) {
          console.log('   Data:', JSON.stringify(data, null, 2));
        }
      }

      // Database logging
      if (this.config.enableDatabaseLog && emailId) {
        const logEvent: LogEvent = {
          email_id: emailId,
          event_type: eventType,
          event_description: description,
          event_data: data
        };

        const { error } = await supabase
          .from('processing_logs')
          .insert(logEvent);

        if (error) {
          console.error('Failed to save log to database:', error);
        }
      }
    } catch (error) {
      console.error('Error in logging service:', error);
    }
  }

  /**
   * Get emoji for event type
   */
  private static getEventEmoji(eventType: EventTypes): string {
    const emojiMap: Record<EventTypes, string> = {
      [EventTypes.EMAIL_RECEIVED]: '📧',
      [EventTypes.ATTACHMENT_RECEIVED]: '📎',
      [EventTypes.PROCESSING_STARTED]: '🔄',
      [EventTypes.PROCESSING_COMPLETED]: '✅',
      [EventTypes.PROCESSING_FAILED]: '❌',
      [EventTypes.AI_PROCESSING_STARTED]: '🤖',
      [EventTypes.AI_PROCESSING_COMPLETED]: '✨',
      [EventTypes.PDF_DETECTED]: '📄',
      [EventTypes.MULTIPLE_INVOICES_DETECTED]: '📚',
      [EventTypes.ERROR]: '🔴',
      [EventTypes.WARNING]: '⚠️',
      [EventTypes.SYSTEM_INFO]: 'ℹ️',
      [EventTypes.CONFIG_LOADED]: '🔧'
    };

    return emojiMap[eventType] || '📝';
  }

  /**
   * Log debug message
   */
  static debug(message: string, data?: any): void {
    if (this.config.logLevel === 'debug' && this.config.enableConsoleLog) {
      console.log(`🐛 [DEBUG] ${message}`, data || '');
    }
  }

  /**
   * Log info message
   */
  static info(message: string, data?: any): void {
    if (this.config.enableConsoleLog) {
      console.log(`ℹ️ [INFO] ${message}`, data || '');
    }
  }

  /**
   * Log warning
   */
  static warn(message: string, data?: any): void {
    if (this.config.enableConsoleLog) {
      console.warn(`⚠️ [WARN] ${message}`, data || '');
    }
  }

  /**
   * Log error
   */
  static error(message: string, error?: any): void {
    console.error(`❌ [ERROR] ${message}`, error || '');
    
    // You could also send to error tracking service here
    // e.g., Sentry.captureException(error);
  }

  /**
   * Set logging configuration
   */
  static setConfig(config: Partial<LoggingConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  static getConfig(): LoggingConfig {
    return this.config;
  }
}

// Export for backward compatibility
export const logProcessingEvent = LoggingService.logProcessingEvent.bind(LoggingService);
export const logger = LoggingService;

// Re-export types
export { EventTypes } from '../types/logging';