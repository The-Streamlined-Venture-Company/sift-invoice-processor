/**
 * API Types and Interfaces
 */

import { Request } from 'express';

/**
 * Extended Express Request with authentication
 */
export interface AuthenticatedRequest extends Request {
  clientId?: string;
  userId?: string;
  email?: string;
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

/**
 * Pagination response
 */
export interface PaginationResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * API Response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

/**
 * Email list response
 */
export interface EmailListResponse {
  emails: any[];
  pagination: PaginationResponse;
}

/**
 * Invoice list response
 */
export interface InvoiceListResponse {
  invoices: any[];
  pagination: PaginationResponse;
  stats?: {
    totalAmount: number;
    totalCount: number;
    byVendor: Record<string, number>;
    byCurrency: Record<string, number>;
  };
}

/**
 * Log entry
 */
export interface LogEntry {
  id: string;
  event: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
}

/**
 * Settings response
 */
export interface SettingsResponse {
  settings: {
    email_notifications: boolean;
    auto_export: boolean;
    confidence_threshold: number;
    allowed_senders: string[];
    custom_fields?: any[];
  };
}

/**
 * Webhook payload
 */
export interface WebhookPayload {
  event: string;
  data: any;
  timestamp: string;
  signature?: string;
}

/**
 * Error response
 */
export interface ErrorResponse {
  error: string;
  message?: string;
  code?: string;
  statusCode: number;
}