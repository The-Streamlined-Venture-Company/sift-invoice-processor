/**
 * Rate Limiting Middleware
 * Protects API endpoints from abuse and DDoS attacks
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../services/logger.js';
import { db } from '../repositories/database.repository.js';

interface RateLimitOptions {
  windowMs?: number;  // Time window in milliseconds
  max?: number;        // Max requests per window
  message?: string;    // Error message
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (req: Request) => string;
  handler?: (req: Request, res: Response) => void;
}

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

// In-memory store (can be replaced with Redis for distributed systems)
const rateLimitStore: RateLimitStore = {};

// Cleanup old entries periodically
setInterval(() => {
  const now = Date.now();
  Object.keys(rateLimitStore).forEach(key => {
    if (rateLimitStore[key].resetTime < now) {
      delete rateLimitStore[key];
    }
  });
}, 60000); // Clean every minute

/**
 * Create rate limiter with specific options
 */
export function createRateLimiter(options: RateLimitOptions = {}) {
  const {
    windowMs = 60000,  // 1 minute default
    max = 100,          // 100 requests per minute default
    message = 'Too many requests, please try again later.',
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
    keyGenerator = (req: Request) => {
      // Default: Use IP + user ID if authenticated
      const ip = req.ip || req.connection.remoteAddress || 'unknown';
      const userId = (req as any).clientId || (req as any).user?.id || 'anonymous';
      return `${ip}:${userId}`;
    },
    handler = (req: Request, res: Response) => {
      res.status(429).json({
        error: message,
        retryAfter: Math.ceil(windowMs / 1000)
      });
    }
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = keyGenerator(req);
      const now = Date.now();
      const resetTime = now + windowMs;

      // Get or create rate limit entry
      if (!rateLimitStore[key] || rateLimitStore[key].resetTime < now) {
        rateLimitStore[key] = {
          count: 0,
          resetTime
        };
      }

      const rateLimit = rateLimitStore[key];

      // Check if limit exceeded
      if (rateLimit.count >= max) {
        logger.warn('Rate limit exceeded', {
          key,
          count: rateLimit.count,
          max,
          ip: req.ip,
          path: req.path,
          method: req.method
        });

        // Set rate limit headers
        res.setHeader('X-RateLimit-Limit', max.toString());
        res.setHeader('X-RateLimit-Remaining', '0');
        res.setHeader('X-RateLimit-Reset', new Date(rateLimit.resetTime).toISOString());
        res.setHeader('Retry-After', Math.ceil((rateLimit.resetTime - now) / 1000).toString());

        return handler(req, res);
      }

      // Increment counter (may be adjusted based on response)
      rateLimit.count++;

      // Set rate limit headers
      res.setHeader('X-RateLimit-Limit', max.toString());
      res.setHeader('X-RateLimit-Remaining', Math.max(0, max - rateLimit.count).toString());
      res.setHeader('X-RateLimit-Reset', new Date(rateLimit.resetTime).toISOString());

      // Adjust counter based on response
      if (skipSuccessfulRequests || skipFailedRequests) {
        const originalSend = res.send;
        res.send = function(data) {
          if (skipSuccessfulRequests && res.statusCode < 400) {
            rateLimit.count--;
          }
          if (skipFailedRequests && res.statusCode >= 400) {
            rateLimit.count--;
          }
          return originalSend.call(this, data);
        };
      }

      next();
    } catch (error) {
      logger.error('Rate limiter error:', error as Error);
      next(); // Don't block on rate limiter errors
    }
  };
}

/**
 * Pre-configured rate limiters for different use cases
 */
export const rateLimiters = {
  // Strict limit for authentication endpoints
  auth: createRateLimiter({
    windowMs: 15 * 60 * 1000,  // 15 minutes
    max: 5,                     // 5 attempts per 15 minutes
    message: 'Too many authentication attempts, please try again later.',
    skipSuccessfulRequests: true
  }),

  // Standard API rate limit
  api: createRateLimiter({
    windowMs: 60 * 1000,        // 1 minute
    max: 100,                   // 100 requests per minute
    message: 'API rate limit exceeded.'
  }),

  // Webhook rate limit (more lenient)
  webhook: createRateLimiter({
    windowMs: 60 * 1000,        // 1 minute
    max: 500,                   // 500 requests per minute
    message: 'Webhook rate limit exceeded.'
  }),

  // File upload rate limit
  upload: createRateLimiter({
    windowMs: 60 * 60 * 1000,   // 1 hour
    max: 100,                   // 100 uploads per hour
    message: 'Upload rate limit exceeded.',
    keyGenerator: (req) => {
      // Rate limit by user only, not IP
      return (req as any).clientId || 'anonymous';
    }
  }),

  // Email processing rate limit
  emailProcessing: createRateLimiter({
    windowMs: 60 * 1000,        // 1 minute
    max: 50,                    // 50 emails per minute
    message: 'Email processing rate limit exceeded.'
  })
};

/**
 * Dynamic rate limiter based on client subscription/tier
 */
export async function createDynamicRateLimiter() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = (req as any).clientId;
      
      if (!clientId) {
        // Use default rate limit for unauthenticated requests
        return rateLimiters.api(req, res, next);
      }

      // Get client tier from database
      const client = await db.clients.findById(clientId);
      const tier = client?.custom_fields?.tier || 'free';

      // Define tier-based limits
      const tierLimits = {
        free: { windowMs: 60000, max: 50 },
        basic: { windowMs: 60000, max: 200 },
        premium: { windowMs: 60000, max: 500 },
        enterprise: { windowMs: 60000, max: 2000 }
      };

      const limits = tierLimits[tier as keyof typeof tierLimits] || tierLimits.free;

      // Create and apply rate limiter
      const limiter = createRateLimiter({
        ...limits,
        message: `Rate limit exceeded for ${tier} tier.`,
        keyGenerator: () => clientId
      });

      return limiter(req, res, next);
    } catch (error) {
      logger.error('Dynamic rate limiter error:', error as Error);
      next(); // Don't block on errors
    }
  };
}

/**
 * IP-based rate limiter for public endpoints
 */
export const ipRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many requests from this IP address.',
  keyGenerator: (req) => req.ip || 'unknown'
});

export default {
  createRateLimiter,
  rateLimiters,
  createDynamicRateLimiter,
  ipRateLimiter
};