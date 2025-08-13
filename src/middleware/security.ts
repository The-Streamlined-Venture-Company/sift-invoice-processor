/**
 * Comprehensive Security Configuration
 * Combines all security middleware for easy application
 */

import express, { Application, Request, Response, NextFunction } from 'express';
import { rateLimiters, createDynamicRateLimiter } from './rateLimiter.js';
import { validate, sanitizeInputs, ValidationSchemas } from './validation.js';
import { securityHeaders, apiSecurityHeaders, devSecurityHeaders, secureCors } from './securityHeaders.js';
import { webhookProviders, WebhookRetryHandler } from './webhookSecurity.js';
import { logger } from '../services/logger.js';

// Security configuration based on environment
const isDevelopment = process.env.NODE_ENV === 'development';
const isProduction = process.env.NODE_ENV === 'production';

/**
 * Apply comprehensive security to an Express application
 */
export function applySecurity(app: Application): void {
  // 1. Trust proxy (for accurate IP addresses behind reverse proxy)
  app.set('trust proxy', 1);

  // 2. Body parser limits to prevent large payload attacks
  app.use(express.json({ 
    limit: '10mb',
    verify: (req: Request, res: Response, buf: Buffer) => {
      // Store raw body for webhook signature verification
      (req as any).rawBody = buf.toString('utf8');
    }
  }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // 3. Global security headers
  if (isProduction) {
    app.use(securityHeaders());
  } else {
    app.use(devSecurityHeaders());
  }

  // 4. CORS configuration
  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
    'http://localhost:3000',
    'http://localhost:5173',
    'https://sift.email'
  ];
  app.use(secureCors(allowedOrigins));

  // 5. Global input sanitization
  app.use(sanitizeInputs);

  // 6. Request ID for tracking
  app.use((req: Request, res: Response, next: NextFunction) => {
    (req as any).requestId = crypto.randomUUID();
    res.setHeader('X-Request-ID', (req as any).requestId);
    next();
  });

  // 7. Log all requests
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      
      logger.info('HTTP Request', {
        requestId: (req as any).requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        ip: req.ip,
        userAgent: req.headers['user-agent']
      });
    });
    
    next();
  });

  logger.info('Security middleware applied', {
    environment: process.env.NODE_ENV,
    corsOrigins: allowedOrigins.length,
    securityLevel: isProduction ? 'strict' : 'development'
  });
}

/**
 * Secure API routes with appropriate middleware
 */
export function secureApiRoutes(app: Application): void {
  // Authentication endpoints (strict rate limiting)
  app.use('/api/auth/login', rateLimiters.auth, validate('login'));
  app.use('/api/auth/register', rateLimiters.auth, validate('register'));
  app.use('/api/auth/reset-password', rateLimiters.auth);

  // General API endpoints
  app.use('/api/', rateLimiters.api);
  app.use('/api/', apiSecurityHeaders());

  // Client endpoints with validation
  app.use('/api/clients/:id', validate('updateClient'));
  
  // Email endpoints with validation
  app.use('/api/emails', validate('getEmails'));
  
  // Invoice endpoints with validation
  app.use('/api/invoices', validate('createInvoice'));
  
  // Settings endpoints with validation
  app.use('/api/settings/custom-fields', validate('updateCustomFields'));

  // Webhook endpoints with signature verification
  app.use('/webhook/agentmail', webhookProviders.agentmail);
  app.use('/webhook/stripe', webhookProviders.stripe);
  app.use('/webhook/github', webhookProviders.github);
  app.use('/webhook/*', webhookProviders.custom);

  // File upload endpoints with special rate limiting
  app.use('/api/upload', rateLimiters.upload);

  // Dynamic rate limiting based on client tier
  app.use('/api/', createDynamicRateLimiter());

  logger.info('API route security configured');
}

/**
 * Error handling middleware for security errors
 */
export function securityErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Log security-related errors
  if (err.name === 'UnauthorizedError' || err.message.includes('auth')) {
    logger.warn('Security error', {
      error: err.message,
      path: req.path,
      method: req.method,
      ip: req.ip,
      requestId: (req as any).requestId
    });
  }

  // Don't leak error details in production
  if (isProduction) {
    const statusCode = (err as any).statusCode || 500;
    const message = statusCode === 500 ? 'Internal Server Error' : err.message;
    
    res.status(statusCode).json({
      error: message,
      requestId: (req as any).requestId
    });
  } else {
    // Development: Include error details
    res.status((err as any).statusCode || 500).json({
      error: err.message,
      stack: err.stack,
      requestId: (req as any).requestId
    });
  }
}

/**
 * Security monitoring and alerting
 */
export class SecurityMonitor {
  private suspiciousActivity: Map<string, number> = new Map();
  private alertThreshold: number = 10;
  private windowMs: number = 300000; // 5 minutes

  constructor(alertThreshold: number = 10) {
    this.alertThreshold = alertThreshold;
    
    // Clean up old entries periodically
    setInterval(() => {
      const cutoff = Date.now() - this.windowMs;
      for (const [key, timestamp] of this.suspiciousActivity.entries()) {
        if (timestamp < cutoff) {
          this.suspiciousActivity.delete(key);
        }
      }
    }, 60000);
  }

  recordSuspiciousActivity(ip: string, reason: string): void {
    const key = `${ip}:${reason}`;
    const count = (this.suspiciousActivity.get(key) || 0) + 1;
    this.suspiciousActivity.set(key, Date.now());

    if (count >= this.alertThreshold) {
      this.triggerAlert(ip, reason, count);
    }

    logger.warn('Suspicious activity detected', {
      ip,
      reason,
      count,
      threshold: this.alertThreshold
    });
  }

  private async triggerAlert(ip: string, reason: string, count: number): Promise<void> {
    logger.error('SECURITY ALERT: Threshold exceeded', null, {
      ip,
      reason,
      count,
      threshold: this.alertThreshold
    });

    // In production, send alert to monitoring service
    if (isProduction && process.env.ALERT_WEBHOOK_URL) {
      const webhook = new WebhookRetryHandler();
      await webhook.sendWebhook(
        process.env.ALERT_WEBHOOK_URL,
        {
          type: 'security_alert',
          severity: 'high',
          ip,
          reason,
          count,
          timestamp: new Date().toISOString()
        },
        process.env.ALERT_WEBHOOK_SECRET || '',
        { timeout: 5000 }
      );
    }
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Monitor for suspicious patterns
      const ip = req.ip || 'unknown';
      
      // Check for SQL injection attempts
      const sqlPattern = /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER|CREATE)\b|--|\/\*|\*\/|xp_|sp_|0x)/i;
      const requestData = JSON.stringify({ 
        body: req.body, 
        query: req.query, 
        params: req.params 
      });
      
      if (sqlPattern.test(requestData)) {
        this.recordSuspiciousActivity(ip, 'sql_injection_attempt');
      }

      // Check for XSS attempts
      const xssPattern = /<script|javascript:|onerror=|onclick=|<iframe|<embed|<object/i;
      if (xssPattern.test(requestData)) {
        this.recordSuspiciousActivity(ip, 'xss_attempt');
      }

      // Check for path traversal attempts
      const pathTraversalPattern = /\.\.\/|\.\.\\|%2e%2e%2f|%252e%252e%252f/i;
      if (pathTraversalPattern.test(req.path) || pathTraversalPattern.test(requestData)) {
        this.recordSuspiciousActivity(ip, 'path_traversal_attempt');
      }

      // Check for excessive 4xx errors (possible scanning)
      if (res.statusCode >= 400 && res.statusCode < 500) {
        const errorKey = `${ip}:4xx_errors`;
        const errorCount = (this.suspiciousActivity.get(errorKey) || 0) + 1;
        this.suspiciousActivity.set(errorKey, Date.now());
        
        if (errorCount > 50) {
          this.recordSuspiciousActivity(ip, 'excessive_4xx_errors');
        }
      }

      next();
    };
  }
}

/**
 * Security best practices checker
 */
export function checkSecurityConfiguration(): void {
  const issues: string[] = [];

  // Check environment variables
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    issues.push('JWT_SECRET is missing or too short (minimum 32 characters)');
  }

  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    issues.push('SESSION_SECRET is missing or too short (minimum 32 characters)');
  }

  if (process.env.NODE_ENV === 'production') {
    if (!process.env.WEBHOOK_SECRET) {
      issues.push('WEBHOOK_SECRET is not configured for production');
    }

    if (!process.env.ALLOWED_ORIGINS) {
      issues.push('ALLOWED_ORIGINS is not configured for production');
    }

    if (process.env.JWT_SECRET === 'sift-secret-key-change-in-production') {
      issues.push('Using default JWT_SECRET in production!');
    }
  }

  // Check HTTPS in production
  if (isProduction && !process.env.FORCE_HTTPS) {
    issues.push('HTTPS is not enforced in production (set FORCE_HTTPS=true)');
  }

  if (issues.length > 0) {
    logger.error('Security configuration issues detected:', null, { issues });
    
    if (isProduction) {
      // In production, these are critical
      throw new Error(`Critical security issues: ${issues.join(', ')}`);
    } else {
      // In development, just warn
      logger.warn('Security configuration warnings', { issues });
    }
  } else {
    logger.info('Security configuration check passed');
  }
}

// Export security monitor instance
export const securityMonitor = new SecurityMonitor();

// Export all security utilities
export default {
  applySecurity,
  secureApiRoutes,
  securityErrorHandler,
  SecurityMonitor,
  securityMonitor,
  checkSecurityConfiguration,
  rateLimiters,
  validate,
  sanitizeInputs,
  securityHeaders,
  webhookProviders
};