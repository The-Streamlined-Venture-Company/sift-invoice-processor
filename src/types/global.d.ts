/**
 * Global type definitions
 */

import type { LoggerService } from '../services/logger';

declare global {
  const logger: LoggerService;
  
  // Extend Window for browser environment
  interface Window {
    logger: LoggerService;
  }
}

// Make this file a module
export {};