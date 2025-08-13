/**
 * Input Validation Middleware
 * Validates and sanitizes all incoming data to prevent injection attacks
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../services/logger.js';

// Validation rules
export const ValidationRules = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  alphanumeric: /^[a-zA-Z0-9]+$/,
  url: /^https?:\/\/.+$/,
  apiKey: /^[a-zA-Z0-9_-]{32,128}$/,
  filename: /^[a-zA-Z0-9_.-]+$/,
  invoiceNumber: /^[a-zA-Z0-9_/-]+$/,
  companyName: /^[a-zA-Z0-9\s&.,'-]+$/,
  phoneNumber: /^\+?[1-9]\d{1,14}$/,
  amount: /^\d+(\.\d{1,2})?$/
};

// Sanitization functions
export const Sanitizers = {
  escapeHtml: (str: string): string => {
    const htmlEscapes: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
      '/': '&#x2F;'
    };
    return str.replace(/[&<>"'\/]/g, s => htmlEscapes[s]);
  },

  removeScripts: (str: string): string => {
    return str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  },

  sanitizeFilename: (filename: string): string => {
    return filename
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '_')
      .substring(0, 255);
  },

  sanitizeEmail: (email: string): string => {
    return email.toLowerCase().trim();
  },

  sanitizeUrl: (url: string): string => {
    try {
      const parsed = new URL(url);
      // Only allow http and https protocols
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Invalid protocol');
      }
      return parsed.toString();
    } catch {
      throw new Error('Invalid URL');
    }
  },

  truncate: (str: string, maxLength: number): string => {
    return str.length > maxLength ? str.substring(0, maxLength) : str;
  }
};

// Validation schemas for different endpoints
export const ValidationSchemas = {
  // Auth endpoints
  login: {
    body: {
      email: { required: true, type: 'string', pattern: ValidationRules.email, sanitize: Sanitizers.sanitizeEmail },
      password: { required: true, type: 'string', minLength: 8, maxLength: 128 }
    }
  },

  register: {
    body: {
      email: { required: true, type: 'string', pattern: ValidationRules.email, sanitize: Sanitizers.sanitizeEmail },
      password: { required: true, type: 'string', minLength: 8, maxLength: 128 },
      company_name: { required: true, type: 'string', pattern: ValidationRules.companyName, maxLength: 100 }
    }
  },

  // Client endpoints
  updateClient: {
    params: {
      id: { required: true, type: 'string', pattern: ValidationRules.uuid }
    },
    body: {
      company_name: { type: 'string', pattern: ValidationRules.companyName, maxLength: 100 },
      webhook_url: { type: 'string', pattern: ValidationRules.url, sanitize: Sanitizers.sanitizeUrl },
      webhook_secret: { type: 'string', minLength: 32, maxLength: 128 },
      custom_fields: { type: 'object', maxProperties: 20 }
    }
  },

  // Email endpoints
  getEmails: {
    query: {
      limit: { type: 'number', min: 1, max: 100, default: 20 },
      offset: { type: 'number', min: 0, default: 0 },
      status: { type: 'string', enum: ['pending', 'processing', 'completed', 'failed'] },
      from_date: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}$/ },
      to_date: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}$/ }
    }
  },

  // Invoice endpoints
  createInvoice: {
    body: {
      filename: { required: true, type: 'string', sanitize: Sanitizers.sanitizeFilename },
      vendor: { required: true, type: 'string', maxLength: 200 },
      invoice_number: { type: 'string', pattern: ValidationRules.invoiceNumber, maxLength: 50 },
      total: { required: true, type: 'string', pattern: ValidationRules.amount },
      currency: { type: 'string', enum: ['USD', 'EUR', 'GBP', 'CAD', 'AUD'], default: 'USD' },
      confidence: { type: 'number', min: 0, max: 100 }
    }
  },

  // Webhook endpoints
  webhook: {
    headers: {
      'x-webhook-signature': { type: 'string', minLength: 64, maxLength: 128 },
      'x-webhook-timestamp': { type: 'string', pattern: /^\d{10,13}$/ }
    },
    body: {
      event: { required: true, type: 'string', maxLength: 50 },
      data: { required: true, type: 'object' }
    }
  },

  // Settings endpoints
  updateCustomFields: {
    body: {
      fields: { 
        required: true, 
        type: 'array', 
        maxItems: 20,
        items: {
          name: { required: true, type: 'string', pattern: /^[a-zA-Z0-9_]+$/, maxLength: 50 },
          label: { required: true, type: 'string', maxLength: 100 },
          type: { required: true, type: 'string', enum: ['text', 'number', 'date', 'select'] },
          required: { type: 'boolean', default: false },
          options: { type: 'array', maxItems: 50 }
        }
      }
    }
  }
};

/**
 * Validate a value against a schema
 */
function validateValue(value: any, schema: any, path: string): { valid: boolean; errors: string[]; sanitized: any } {
  const errors: string[] = [];
  let sanitized = value;

  // Check required
  if (schema.required && (value === undefined || value === null || value === '')) {
    errors.push(`${path} is required`);
    return { valid: false, errors, sanitized };
  }

  // Skip validation if value is not provided and not required
  if (!schema.required && (value === undefined || value === null)) {
    return { valid: true, errors: [], sanitized: schema.default !== undefined ? schema.default : value };
  }

  // Type validation
  if (schema.type) {
    const actualType = Array.isArray(value) ? 'array' : typeof value;
    if (actualType !== schema.type) {
      // Try type coercion for numbers
      if (schema.type === 'number' && actualType === 'string') {
        const parsed = Number(value);
        if (!isNaN(parsed)) {
          sanitized = parsed;
        } else {
          errors.push(`${path} must be a ${schema.type}`);
        }
      } else {
        errors.push(`${path} must be a ${schema.type}`);
      }
    }
  }

  // Pattern validation
  if (schema.pattern && typeof sanitized === 'string') {
    const pattern = schema.pattern instanceof RegExp ? schema.pattern : new RegExp(schema.pattern);
    if (!pattern.test(sanitized)) {
      errors.push(`${path} has invalid format`);
    }
  }

  // String length validation
  if (typeof sanitized === 'string') {
    if (schema.minLength && sanitized.length < schema.minLength) {
      errors.push(`${path} must be at least ${schema.minLength} characters`);
    }
    if (schema.maxLength && sanitized.length > schema.maxLength) {
      errors.push(`${path} must be at most ${schema.maxLength} characters`);
      sanitized = sanitized.substring(0, schema.maxLength);
    }
  }

  // Number range validation
  if (typeof sanitized === 'number') {
    if (schema.min !== undefined && sanitized < schema.min) {
      errors.push(`${path} must be at least ${schema.min}`);
    }
    if (schema.max !== undefined && sanitized > schema.max) {
      errors.push(`${path} must be at most ${schema.max}`);
    }
  }

  // Enum validation
  if (schema.enum && !schema.enum.includes(sanitized)) {
    errors.push(`${path} must be one of: ${schema.enum.join(', ')}`);
  }

  // Array validation
  if (Array.isArray(sanitized)) {
    if (schema.minItems && sanitized.length < schema.minItems) {
      errors.push(`${path} must have at least ${schema.minItems} items`);
    }
    if (schema.maxItems && sanitized.length > schema.maxItems) {
      errors.push(`${path} must have at most ${schema.maxItems} items`);
      sanitized = sanitized.slice(0, schema.maxItems);
    }
    if (schema.items) {
      sanitized = sanitized.map((item, index) => {
        const result = validateValue(item, schema.items, `${path}[${index}]`);
        errors.push(...result.errors);
        return result.sanitized;
      });
    }
  }

  // Object validation
  if (schema.type === 'object' && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
    if (schema.maxProperties && Object.keys(sanitized).length > schema.maxProperties) {
      errors.push(`${path} must have at most ${schema.maxProperties} properties`);
    }
  }

  // Apply sanitization
  if (schema.sanitize && typeof schema.sanitize === 'function') {
    try {
      sanitized = schema.sanitize(sanitized);
    } catch (error) {
      errors.push(`${path} sanitization failed: ${(error as Error).message}`);
    }
  }

  return { valid: errors.length === 0, errors, sanitized };
}

/**
 * Create validation middleware for a schema
 */
export function validate(schemaName: keyof typeof ValidationSchemas) {
  const schema = ValidationSchemas[schemaName];

  return (req: Request, res: Response, next: NextFunction) => {
    const errors: string[] = [];
    const sanitized: any = {};

    // Validate each part of the request
    for (const [part, partSchema] of Object.entries(schema)) {
      const source = (req as any)[part];
      sanitized[part] = {};

      if (!source && Object.values(partSchema).some((s: any) => s.required)) {
        errors.push(`Missing required ${part} data`);
        continue;
      }

      for (const [field, fieldSchema] of Object.entries(partSchema)) {
        const result = validateValue(source?.[field], fieldSchema, `${part}.${field}`);
        if (!result.valid) {
          errors.push(...result.errors);
        }
        sanitized[part][field] = result.sanitized;
      }
    }

    if (errors.length > 0) {
      logger.warn('Validation failed', {
        path: req.path,
        method: req.method,
        errors,
        ip: req.ip
      });

      return res.status(400).json({
        error: 'Validation failed',
        details: errors
      });
    }

    // Replace request data with sanitized versions
    if (sanitized.body) req.body = sanitized.body;
    if (sanitized.query) req.query = sanitized.query;
    if (sanitized.params) req.params = sanitized.params;

    next();
  };
}

/**
 * Custom validation middleware for complex scenarios
 */
export function customValidate(validationFunc: (req: Request) => { valid: boolean; errors?: string[] }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = validationFunc(req);
    
    if (!result.valid) {
      logger.warn('Custom validation failed', {
        path: req.path,
        method: req.method,
        errors: result.errors,
        ip: req.ip
      });

      return res.status(400).json({
        error: 'Validation failed',
        details: result.errors || ['Invalid request']
      });
    }

    next();
  };
}

/**
 * Sanitize all string inputs to prevent XSS
 */
export function sanitizeInputs(req: Request, res: Response, next: NextFunction) {
  const sanitizeObject = (obj: any): any => {
    if (typeof obj === 'string') {
      return Sanitizers.escapeHtml(obj);
    } else if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    } else if (obj && typeof obj === 'object') {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = sanitizeObject(value);
      }
      return sanitized;
    }
    return obj;
  };

  if (req.body) req.body = sanitizeObject(req.body);
  if (req.query) req.query = sanitizeObject(req.query);
  if (req.params) req.params = sanitizeObject(req.params);

  next();
}

export default {
  ValidationRules,
  Sanitizers,
  ValidationSchemas,
  validate,
  customValidate,
  sanitizeInputs
};