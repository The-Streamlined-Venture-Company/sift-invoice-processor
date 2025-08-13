/**
 * Security Headers Middleware
 * Implements comprehensive HTTP security headers to protect against common attacks
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../services/logger.js';

interface SecurityHeadersOptions {
  contentSecurityPolicy?: boolean | ContentSecurityPolicyOptions;
  crossOriginEmbedderPolicy?: boolean;
  crossOriginOpenerPolicy?: boolean;
  crossOriginResourcePolicy?: boolean;
  originAgentCluster?: boolean;
  referrerPolicy?: boolean | ReferrerPolicyOptions;
  strictTransportSecurity?: boolean | StrictTransportSecurityOptions;
  xContentTypeOptions?: boolean;
  xDnsPrefetchControl?: boolean;
  xDownloadOptions?: boolean;
  xFrameOptions?: boolean | XFrameOptions;
  xPermittedCrossDomainPolicies?: boolean;
  xXssProtection?: boolean;
  permissionsPolicy?: boolean | PermissionsPolicyOptions;
}

interface ContentSecurityPolicyOptions {
  directives?: Record<string, string[]>;
  reportOnly?: boolean;
  reportUri?: string;
  useNonce?: boolean;
}

interface StrictTransportSecurityOptions {
  maxAge?: number;
  includeSubDomains?: boolean;
  preload?: boolean;
}

interface ReferrerPolicyOptions {
  policy?: string;
}

interface XFrameOptions {
  action?: 'DENY' | 'SAMEORIGIN';
  domain?: string;
}

interface PermissionsPolicyOptions {
  features?: Record<string, string[]>;
}

/**
 * Default CSP directives for maximum security
 */
const defaultCspDirectives = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'unsafe-inline'"], // Will add nonce if enabled
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'https:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'media-src': ["'self'"],
  'object-src': ["'none'"],
  'child-src': ["'self'"],
  'frame-src': ["'self'"],
  'worker-src': ["'self'"],
  'frame-ancestors': ["'self'"],
  'form-action': ["'self'"],
  'base-uri': ["'self'"],
  'manifest-src': ["'self'"],
  'upgrade-insecure-requests': []
};

/**
 * Generate a random nonce for CSP
 */
function generateNonce(): string {
  return crypto.randomBytes(16).toString('base64');
}

/**
 * Format CSP directives into a policy string
 */
function formatCspDirectives(directives: Record<string, string[]>, nonce?: string): string {
  return Object.entries(directives)
    .map(([key, values]) => {
      let valueStr = values.join(' ');
      
      // Add nonce to script-src and style-src if provided
      if (nonce && (key === 'script-src' || key === 'style-src')) {
        // Remove 'unsafe-inline' when using nonce
        valueStr = valueStr.replace("'unsafe-inline'", '').trim();
        valueStr += ` 'nonce-${nonce}'`;
      }
      
      return values.length > 0 ? `${key} ${valueStr}` : key;
    })
    .join('; ');
}

/**
 * Main security headers middleware
 */
export function securityHeaders(options: SecurityHeadersOptions = {}) {
  const {
    contentSecurityPolicy = true,
    crossOriginEmbedderPolicy = true,
    crossOriginOpenerPolicy = true,
    crossOriginResourcePolicy = false,
    originAgentCluster = true,
    referrerPolicy = true,
    strictTransportSecurity = true,
    xContentTypeOptions = true,
    xDnsPrefetchControl = true,
    xDownloadOptions = true,
    xFrameOptions = true,
    xPermittedCrossDomainPolicies = false,
    xXssProtection = false, // Deprecated, CSP is better
    permissionsPolicy = true
  } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Content Security Policy
      if (contentSecurityPolicy) {
        const cspOptions = typeof contentSecurityPolicy === 'object' 
          ? contentSecurityPolicy 
          : {} as ContentSecurityPolicyOptions;
        
        const directives = { ...defaultCspDirectives, ...cspOptions.directives };
        
        // Generate nonce if requested
        let nonce: string | undefined;
        if (cspOptions.useNonce) {
          nonce = generateNonce();
          (res as any).locals.cspNonce = nonce;
        }
        
        const policy = formatCspDirectives(directives, nonce);
        const headerName = cspOptions.reportOnly 
          ? 'Content-Security-Policy-Report-Only' 
          : 'Content-Security-Policy';
        
        res.setHeader(headerName, policy);
        
        if (cspOptions.reportUri) {
          res.setHeader('Report-To', JSON.stringify({
            group: 'csp-endpoint',
            max_age: 86400,
            endpoints: [{ url: cspOptions.reportUri }]
          }));
        }
      }

      // Cross-Origin-Embedder-Policy
      if (crossOriginEmbedderPolicy) {
        res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
      }

      // Cross-Origin-Opener-Policy
      if (crossOriginOpenerPolicy) {
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      }

      // Cross-Origin-Resource-Policy
      if (crossOriginResourcePolicy) {
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      }

      // Origin-Agent-Cluster
      if (originAgentCluster) {
        res.setHeader('Origin-Agent-Cluster', '?1');
      }

      // Referrer-Policy
      if (referrerPolicy) {
        const policy = typeof referrerPolicy === 'object' 
          ? referrerPolicy.policy || 'strict-origin-when-cross-origin'
          : 'strict-origin-when-cross-origin';
        res.setHeader('Referrer-Policy', policy);
      }

      // Strict-Transport-Security (HSTS)
      if (strictTransportSecurity) {
        const stsOptions = typeof strictTransportSecurity === 'object' 
          ? strictTransportSecurity 
          : {} as StrictTransportSecurityOptions;
        
        const maxAge = stsOptions.maxAge || 31536000; // 1 year default
        let policy = `max-age=${maxAge}`;
        
        if (stsOptions.includeSubDomains !== false) {
          policy += '; includeSubDomains';
        }
        
        if (stsOptions.preload) {
          policy += '; preload';
        }
        
        res.setHeader('Strict-Transport-Security', policy);
      }

      // X-Content-Type-Options
      if (xContentTypeOptions) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      }

      // X-DNS-Prefetch-Control
      if (xDnsPrefetchControl) {
        res.setHeader('X-DNS-Prefetch-Control', 'off');
      }

      // X-Download-Options
      if (xDownloadOptions) {
        res.setHeader('X-Download-Options', 'noopen');
      }

      // X-Frame-Options
      if (xFrameOptions) {
        const frameOptions = typeof xFrameOptions === 'object' ? xFrameOptions : {} as XFrameOptions;
        const action = frameOptions.action || 'DENY';
        
        if (action === 'SAMEORIGIN' || action === 'DENY') {
          res.setHeader('X-Frame-Options', action);
        } else if (frameOptions.domain) {
          res.setHeader('X-Frame-Options', `ALLOW-FROM ${frameOptions.domain}`);
        }
      }

      // X-Permitted-Cross-Domain-Policies
      if (xPermittedCrossDomainPolicies) {
        res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
      }

      // X-XSS-Protection (deprecated but still used by older browsers)
      if (xXssProtection) {
        res.setHeader('X-XSS-Protection', '0'); // Disabled as it can create vulnerabilities
      }

      // Permissions-Policy (replaces Feature-Policy)
      if (permissionsPolicy) {
        const ppOptions = typeof permissionsPolicy === 'object' 
          ? permissionsPolicy 
          : {} as PermissionsPolicyOptions;
        
        const defaultFeatures = {
          accelerometer: [],
          camera: [],
          geolocation: [],
          gyroscope: [],
          magnetometer: [],
          microphone: [],
          payment: [],
          usb: []
        };
        
        const features = { ...defaultFeatures, ...ppOptions.features };
        const policy = Object.entries(features)
          .map(([feature, allowList]) => {
            if (allowList.length === 0) return `${feature}=()`;
            return `${feature}=(${allowList.join(' ')})`;
          })
          .join(', ');
        
        res.setHeader('Permissions-Policy', policy);
      }

      // Remove potentially dangerous headers
      res.removeHeader('X-Powered-By');
      res.removeHeader('Server');

      next();
    } catch (error) {
      logger.error('Security headers middleware error:', error as Error);
      next(); // Don't block on header errors
    }
  };
}

/**
 * CORS configuration with security in mind
 */
export function secureCors(allowedOrigins: string[] = []) {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours
    }
    
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
    } else {
      next();
    }
  };
}

/**
 * Prevent clickjacking attacks
 */
export function antiClickjacking() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    next();
  };
}

/**
 * API-specific security headers (stricter)
 */
export function apiSecurityHeaders() {
  return securityHeaders({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'none'"],
        'frame-ancestors': ["'none'"]
      }
    },
    crossOriginResourcePolicy: true,
    xFrameOptions: { action: 'DENY' },
    permissionsPolicy: {
      features: {} // Disable all features for API
    }
  });
}

/**
 * Development-friendly security headers (more permissive)
 */
export function devSecurityHeaders() {
  return securityHeaders({
    contentSecurityPolicy: {
      directives: {
        ...defaultCspDirectives,
        'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        'connect-src': ["'self'", 'ws:', 'wss:', 'http:', 'https:']
      },
      reportOnly: true
    },
    strictTransportSecurity: false // Disable HSTS in development
  });
}

export default {
  securityHeaders,
  secureCors,
  antiClickjacking,
  apiSecurityHeaders,
  devSecurityHeaders
};