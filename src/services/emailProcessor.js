/**
 * Email Processor - JavaScript compatibility layer
 * Re-exports TypeScript implementation for backward compatibility
 */

// Re-export everything from the TypeScript implementation
export { 
  emailProcessor as default,
  emailProcessor,
  processIncomingEmail,
  processEmailAsync,
  EmailProcessor,
  NotificationEvent
} from './emailProcessor.ts';

// Also export types for JavaScript consumers
export * from './emailProcessor.ts';