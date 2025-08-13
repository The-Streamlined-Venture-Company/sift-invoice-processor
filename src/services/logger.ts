/**
 * Enhanced Logging Service
 * Centralized, structured logging with environment-aware configuration
 */

import { Config } from '../config/config.service';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4
}

export interface LogContext {
  [key: string]: any;
  correlationId?: string;
  userId?: string;
  clientId?: string;
  emailId?: string;
  invoiceId?: string;
  requestId?: string;
  duration?: number;
  error?: Error | any;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  levelName: string;
  message: string;
  context?: LogContext;
  source?: string;
  stack?: string;
}

class LoggerService {
  private static instance: LoggerService;
  private logLevel: LogLevel;
  private isDevelopment: boolean;
  private isTest: boolean;
  private useEmojis: boolean;
  private logBuffer: LogEntry[] = [];
  private flushInterval: NodeJS.Timeout | null = null;

  private constructor() {
    this.isDevelopment = Config.get('env') === 'development';
    this.isTest = Config.get('env') === 'test';
    this.useEmojis = this.isDevelopment && !this.isTest;
    
    // Set log level based on environment
    this.logLevel = this.getLogLevelFromEnv();
    
    // Start flush interval for production
    if (!this.isDevelopment && !this.isTest) {
      this.startFlushInterval();
    }
  }

  static getInstance(): LoggerService {
    if (!LoggerService.instance) {
      LoggerService.instance = new LoggerService();
    }
    return LoggerService.instance;
  }

  private getLogLevelFromEnv(): LogLevel {
    const envLevel = process.env.LOG_LEVEL?.toUpperCase();
    
    if (this.isTest) return LogLevel.ERROR; // Only errors in tests
    if (this.isDevelopment) return LogLevel.DEBUG; // Everything in dev
    
    // Production defaults
    switch (envLevel) {
      case 'DEBUG': return LogLevel.DEBUG;
      case 'INFO': return LogLevel.INFO;
      case 'WARN': return LogLevel.WARN;
      case 'ERROR': return LogLevel.ERROR;
      case 'FATAL': return LogLevel.FATAL;
      default: return LogLevel.INFO; // Production default
    }
  }

  private startFlushInterval(): void {
    this.flushInterval = setInterval(() => {
      this.flush();
    }, 5000); // Flush every 5 seconds
  }

  private getEmoji(level: LogLevel): string {
    if (!this.useEmojis) return '';
    
    switch (level) {
      case LogLevel.DEBUG: return '🔍 ';
      case LogLevel.INFO: return '📊 ';
      case LogLevel.WARN: return '⚠️  ';
      case LogLevel.ERROR: return '❌ ';
      case LogLevel.FATAL: return '💀 ';
      default: return '';
    }
  }

  private getLevelName(level: LogLevel): string {
    switch (level) {
      case LogLevel.DEBUG: return 'DEBUG';
      case LogLevel.INFO: return 'INFO';
      case LogLevel.WARN: return 'WARN';
      case LogLevel.ERROR: return 'ERROR';
      case LogLevel.FATAL: return 'FATAL';
      default: return 'UNKNOWN';
    }
  }

  private formatMessage(level: LogLevel, message: string, context?: LogContext): string {
    const emoji = this.getEmoji(level);
    const timestamp = new Date().toISOString();
    
    if (this.isDevelopment) {
      // Dev format: emoji, message, and inline context
      let formatted = `${emoji}${message}`;
      if (context && Object.keys(context).length > 0) {
        const contextStr = Object.entries(context)
          .filter(([key]) => key !== 'error' && key !== 'stack')
          .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
          .join(' ');
        if (contextStr) {
          formatted += ` | ${contextStr}`;
        }
      }
      return formatted;
    } else {
      // Production format: JSON structured logging
      const logEntry: LogEntry = {
        timestamp,
        level,
        levelName: this.getLevelName(level),
        message,
        context: context || undefined,
        source: this.getCallerInfo()
      };
      return JSON.stringify(logEntry);
    }
  }

  private getCallerInfo(): string | undefined {
    if (!this.isDevelopment) return undefined;
    
    try {
      const stack = new Error().stack;
      if (!stack) return undefined;
      
      const lines = stack.split('\n');
      // Find the first line that's not this logger file
      for (let i = 3; i < lines.length; i++) {
        const line = lines[i];
        if (!line.includes('logger.ts') && !line.includes('logger.js')) {
          const match = line.match(/\((.+):(\d+):(\d+)\)/);
          if (match) {
            const [, file, lineNum] = match;
            const fileName = file.split('/').pop();
            return `${fileName}:${lineNum}`;
          }
        }
      }
    } catch {
      // Ignore errors in getting caller info
    }
    return undefined;
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.logLevel;
  }

  private async persistLog(entry: LogEntry): Promise<void> {
    // In production, buffer logs and flush periodically
    if (!this.isDevelopment && !this.isTest) {
      this.logBuffer.push(entry);
      
      // Flush if buffer is getting large
      if (this.logBuffer.length >= 100) {
        await this.flush();
      }
    }
    
    // Also store important logs in database
    if (entry.level >= LogLevel.ERROR && entry.context?.emailId) {
      try {
        const { logProcessingEvent, EventTypes } = await import('./loggingService.js');
        await logProcessingEvent(
          entry.context.emailId,
          EventTypes.PROCESSING_FAILED,
          entry.message,
          entry.context
        );
      } catch {
        // Don't fail if database logging fails
      }
    }
  }

  async flush(): Promise<void> {
    if (this.logBuffer.length === 0) return;
    
    const toFlush = [...this.logBuffer];
    this.logBuffer = [];
    
    // In production, send to log aggregation service
    // For now, just ensure they're written
    toFlush.forEach(entry => {
      console.log(JSON.stringify(entry));
    });
  }

  // Public logging methods

  debug(message: string, context?: LogContext): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;
    
    const formatted = this.formatMessage(LogLevel.DEBUG, message, context);
    console.log(formatted);
    
    this.persistLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.DEBUG,
      levelName: 'DEBUG',
      message,
      context,
      source: this.getCallerInfo()
    });
  }

  info(message: string, context?: LogContext): void {
    if (!this.shouldLog(LogLevel.INFO)) return;
    
    const formatted = this.formatMessage(LogLevel.INFO, message, context);
    console.log(formatted);
    
    this.persistLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.INFO,
      levelName: 'INFO',
      message,
      context,
      source: this.getCallerInfo()
    });
  }

  warn(message: string, context?: LogContext): void {
    if (!this.shouldLog(LogLevel.WARN)) return;
    
    const formatted = this.formatMessage(LogLevel.WARN, message, context);
    console.warn(formatted);
    
    this.persistLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.WARN,
      levelName: 'WARN',
      message,
      context,
      source: this.getCallerInfo()
    });
  }

  error(message: string, error?: Error | any, context?: LogContext): void {
    if (!this.shouldLog(LogLevel.ERROR)) return;
    
    const errorContext: LogContext = {
      ...context,
      error: error instanceof Error ? {
        message: error.message,
        name: error.name,
        stack: error.stack
      } : error
    };
    
    const formatted = this.formatMessage(LogLevel.ERROR, message, errorContext);
    console.error(formatted);
    
    if (error && this.isDevelopment) {
      console.error(error);
    }
    
    this.persistLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.ERROR,
      levelName: 'ERROR',
      message,
      context: errorContext,
      stack: error?.stack,
      source: this.getCallerInfo()
    });
  }

  fatal(message: string, error?: Error | any, context?: LogContext): void {
    const errorContext: LogContext = {
      ...context,
      error: error instanceof Error ? {
        message: error.message,
        name: error.name,
        stack: error.stack
      } : error
    };
    
    const formatted = this.formatMessage(LogLevel.FATAL, message, errorContext);
    console.error(formatted);
    
    if (error) {
      console.error(error);
    }
    
    this.persistLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.FATAL,
      levelName: 'FATAL',
      message,
      context: errorContext,
      stack: error?.stack,
      source: this.getCallerInfo()
    });
    
    // Fatal errors should trigger alerts in production
    // This would integrate with monitoring services
  }

  // Utility methods

  time(label: string): void {
    if (this.isDevelopment) {
      console.time(label);
    }
  }

  timeEnd(label: string): void {
    if (this.isDevelopment) {
      console.timeEnd(label);
    }
  }

  group(label: string): void {
    if (this.isDevelopment) {
      console.group(this.getEmoji(LogLevel.INFO) + label);
    }
  }

  groupEnd(): void {
    if (this.isDevelopment) {
      console.groupEnd();
    }
  }

  table(data: any): void {
    if (this.isDevelopment) {
      console.table(data);
    }
  }

  // Create child logger with persistent context
  child(context: LogContext): Logger {
    return new ChildLogger(this, context);
  }

  // Shutdown method for cleanup
  async shutdown(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
    }
    await this.flush();
  }
}

// Child logger with persistent context
class ChildLogger {
  constructor(
    private parent: LoggerService,
    private context: LogContext
  ) {}

  private mergeContext(additionalContext?: LogContext): LogContext {
    return { ...this.context, ...additionalContext };
  }

  debug(message: string, context?: LogContext): void {
    this.parent.debug(message, this.mergeContext(context));
  }

  info(message: string, context?: LogContext): void {
    this.parent.info(message, this.mergeContext(context));
  }

  warn(message: string, context?: LogContext): void {
    this.parent.warn(message, this.mergeContext(context));
  }

  error(message: string, error?: Error | any, context?: LogContext): void {
    this.parent.error(message, error, this.mergeContext(context));
  }

  fatal(message: string, error?: Error | any, context?: LogContext): void {
    this.parent.fatal(message, error, this.mergeContext(context));
  }
}

// Export singleton instance
export const logger = LoggerService.getInstance();

// Export type for child loggers
export type Logger = LoggerService | ChildLogger;

// Graceful shutdown handler
process.on('SIGINT', async () => {
  await logger.shutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await logger.shutdown();
  process.exit(0);
});