/**
 * Database Repository Pattern
 * Centralizes all database operations with TypeScript support
 */

import { supabase } from '../utils/supabaseServer.js';
import { logger } from '../services/logger.js';
import type { Database } from '../types/database.types';

// Type definitions
export interface Client {
  id: string;
  email: string;
  company_name: string;
  api_key?: string;
  webhook_url?: string;
  webhook_secret?: string;
  custom_fields?: Record<string, any>;
  google_sheet_id?: string;
  google_sheet_range?: string;
  created_at: string;
  updated_at: string;
}

export interface Email {
  id: string;
  client_id: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  thread_id?: string;
  thread_subject?: string;
  attachments?: any[];
  invoices?: any[];
  processed_at?: string;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed';
  error_message?: string;
  agentmail_thread_id?: string;
  agentmail_message_id?: string;
  document_types?: string[]; // New: types of documents found
  document_count?: number; // New: count of documents
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  email_id: string;
  filename: string;
  data: Record<string, any>;
  confidence: number;
  confidence_explanation?: string;
  exported_to_sheets?: boolean;
  sheet_row_number?: number;
  document_type?: string; // New: type of document (invoice, contract, etc.)
  reference_number?: string; // New: generic reference (invoice_number for invoices)
  document_date?: string; // New: generic date field
  parties?: Record<string, any>; // New: parties involved
  metadata?: Record<string, any>; // New: additional metadata
  created_at: string;
  updated_at: string;
}

export interface ProcessingLog {
  id: string;
  email_id: string;
  event_type: string;
  details?: Record<string, any>;
  timestamp: string;
  created_at: string;
}

// Error handling
export class DatabaseError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

// Base repository class with common operations
abstract class BaseRepository<T> {
  constructor(protected tableName: string) {}

  protected handleError(operation: string, error: any): never {
    logger.error(`Database error in ${operation}:`, error, {
      table: this.tableName,
      operation,
      code: error.code,
      details: error.details
    });
    throw new DatabaseError(
      `${operation} failed: ${error.message}`,
      error.code,
      error.details
    );
  }

  async findById(id: string): Promise<T | null> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('id', id)
        .single();

      if (error && error.code !== 'PGRST116') {
        this.handleError('findById', error);
      }

      return data as T;
    } catch (error) {
      this.handleError('findById', error);
    }
  }

  async findAll(filters?: Record<string, any>): Promise<T[]> {
    try {
      let query = supabase.from(this.tableName).select('*');

      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        });
      }

      const { data, error } = await query;

      if (error) {
        this.handleError('findAll', error);
      }

      return (data as T[]) || [];
    } catch (error) {
      this.handleError('findAll', error);
    }
  }

  async create(entity: Partial<T>): Promise<T> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .insert(entity)
        .select()
        .single();

      if (error) {
        this.handleError('create', error);
      }

      logger.info(`Created ${this.tableName} record`, { id: (data as any).id });
      return data as T;
    } catch (error) {
      this.handleError('create', error);
    }
  }

  async update(id: string, updates: Partial<T>): Promise<T> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        this.handleError('update', error);
      }

      logger.info(`Updated ${this.tableName} record`, { id });
      return data as T;
    } catch (error) {
      this.handleError('update', error);
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from(this.tableName)
        .delete()
        .eq('id', id);

      if (error) {
        this.handleError('delete', error);
      }

      logger.info(`Deleted ${this.tableName} record`, { id });
      return true;
    } catch (error) {
      this.handleError('delete', error);
    }
  }

  async exists(filters: Record<string, any>): Promise<boolean> {
    try {
      let query = supabase
        .from(this.tableName)
        .select('id', { count: 'exact', head: true });

      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          query = query.eq(key, value);
        }
      });

      const { count, error } = await query;

      if (error) {
        this.handleError('exists', error);
      }

      return (count || 0) > 0;
    } catch (error) {
      this.handleError('exists', error);
    }
  }
}

// Client Repository
export class ClientRepository extends BaseRepository<Client> {
  constructor() {
    super('clients');
  }

  async findByEmail(email: string): Promise<Client | null> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('email', email)
        .single();

      if (error && error.code !== 'PGRST116') {
        this.handleError('findByEmail', error);
      }

      return data as Client;
    } catch (error) {
      this.handleError('findByEmail', error);
    }
  }

  async findByApiKey(apiKey: string): Promise<Client | null> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('api_key', apiKey)
        .single();

      if (error && error.code !== 'PGRST116') {
        this.handleError('findByApiKey', error);
      }

      return data as Client;
    } catch (error) {
      this.handleError('findByApiKey', error);
    }
  }

  async updateCustomFields(clientId: string, customFields: Record<string, any>): Promise<Client> {
    return this.update(clientId, { custom_fields: customFields });
  }

  async updateGoogleSheetsConfig(
    clientId: string,
    sheetId: string,
    sheetRange: string
  ): Promise<Client> {
    return this.update(clientId, {
      google_sheet_id: sheetId,
      google_sheet_range: sheetRange
    });
  }
}

// Email Repository
export class EmailRepository extends BaseRepository<Email> {
  constructor() {
    super('emails');
  }

  async findByThreadId(threadId: string): Promise<Email[]> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('thread_id', threadId)
        .order('created_at', { ascending: true });

      if (error) {
        this.handleError('findByThreadId', error);
      }

      return (data as Email[]) || [];
    } catch (error) {
      this.handleError('findByThreadId', error);
    }
  }

  async findByClientId(
    clientId: string,
    options?: {
      limit?: number;
      offset?: number;
      status?: string;
    }
  ): Promise<{ emails: Email[]; total: number }> {
    try {
      let query = supabase
        .from(this.tableName)
        .select('*', { count: 'exact' })
        .eq('client_id', clientId)
        .order('created_at', { ascending: false });

      if (options?.status) {
        query = query.eq('processing_status', options.status);
      }

      if (options?.limit) {
        query = query.limit(options.limit);
      }

      if (options?.offset) {
        query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
      }

      const { data, error, count } = await query;

      if (error) {
        this.handleError('findByClientId', error);
      }

      return {
        emails: (data as Email[]) || [],
        total: count || 0
      };
    } catch (error) {
      this.handleError('findByClientId', error);
    }
  }

  async updateProcessingStatus(
    emailId: string,
    status: Email['processing_status'],
    errorMessage?: string
  ): Promise<Email> {
    const updates: Partial<Email> = {
      processing_status: status,
      processed_at: status === 'completed' ? new Date().toISOString() : undefined,
      error_message: errorMessage
    };

    return this.update(emailId, updates);
  }

  async checkDuplicate(clientId: string, messageId: string): Promise<boolean> {
    return this.exists({
      client_id: clientId,
      agentmail_message_id: messageId
    });
  }

  async getRecentEmails(
    clientId: string,
    hours: number = 24
  ): Promise<Email[]> {
    try {
      const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
      
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('client_id', clientId)
        .gte('created_at', since)
        .order('created_at', { ascending: false });

      if (error) {
        this.handleError('getRecentEmails', error);
      }

      return (data as Email[]) || [];
    } catch (error) {
      this.handleError('getRecentEmails', error);
    }
  }
}

// Document Repository (new, generic)
export class DocumentRepository extends BaseRepository<Document> {
  constructor(tableName: string = 'invoices') { // Still use invoices table for now
    super(tableName);
  }

  async findByType(documentType: string, limit?: number): Promise<Document[]> {
    try {
      const query = this.supabase
        .from(this.tableName)
        .select('*')
        .eq('document_type', documentType);
      
      if (limit) query.limit(limit);
      
      const { data, error } = await query;
      if (error) throw error;
      return (data as Document[]) || [];
    } catch (error) {
      this.handleError('findByType', error);
      return [];
    }
  }

  async findByEmailIdAndType(emailId: string, documentType?: string): Promise<Document[]> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .select('*')
        .eq('email_id', emailId);
      
      if (documentType) {
        query = query.eq('document_type', documentType);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return (data as Document[]) || [];
    } catch (error) {
      this.handleError('findByEmailIdAndType', error);
      return [];
    }
  }
}

// Invoice Repository (extends DocumentRepository for backward compatibility)
export class InvoiceRepository extends DocumentRepository {
  constructor() {
    super('invoices');
  }

  async findByEmailId(emailId: string): Promise<Invoice[]> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('email_id', emailId)
        .order('created_at', { ascending: true });

      if (error) {
        this.handleError('findByEmailId', error);
      }

      return (data as Invoice[]) || [];
    } catch (error) {
      this.handleError('findByEmailId', error);
    }
  }

  async createMultiple(invoices: Partial<Invoice>[]): Promise<Invoice[]> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .insert(invoices)
        .select();

      if (error) {
        this.handleError('createMultiple', error);
      }

      logger.info(`Created ${invoices.length} invoice records`);
      return (data as Invoice[]) || [];
    } catch (error) {
      this.handleError('createMultiple', error);
    }
  }

  async markExported(invoiceId: string, rowNumber: number): Promise<Invoice> {
    return this.update(invoiceId, {
      exported_to_sheets: true,
      sheet_row_number: rowNumber
    });
  }

  async getUnexportedInvoices(emailId?: string): Promise<Invoice[]> {
    try {
      let query = supabase
        .from(this.tableName)
        .select('*')
        .eq('exported_to_sheets', false)
        .order('created_at', { ascending: true });

      if (emailId) {
        query = query.eq('email_id', emailId);
      }

      const { data, error } = await query;

      if (error) {
        this.handleError('getUnexportedInvoices', error);
      }

      return (data as Invoice[]) || [];
    } catch (error) {
      this.handleError('getUnexportedInvoices', error);
    }
  }
}

// Processing Log Repository
export class ProcessingLogRepository extends BaseRepository<ProcessingLog> {
  constructor() {
    super('processing_logs');
  }

  async findByEmailId(emailId: string): Promise<ProcessingLog[]> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('email_id', emailId)
        .order('timestamp', { ascending: true });

      if (error) {
        this.handleError('findByEmailId', error);
      }

      return (data as ProcessingLog[]) || [];
    } catch (error) {
      this.handleError('findByEmailId', error);
    }
  }

  async logEvent(
    emailId: string,
    eventType: string,
    details?: Record<string, any>
  ): Promise<ProcessingLog> {
    return this.create({
      email_id: emailId,
      event_type: eventType,
      details,
      timestamp: new Date().toISOString()
    });
  }

  async getRecentLogs(
    hours: number = 24,
    eventType?: string
  ): Promise<ProcessingLog[]> {
    try {
      const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
      
      let query = supabase
        .from(this.tableName)
        .select('*')
        .gte('timestamp', since)
        .order('timestamp', { ascending: false });

      if (eventType) {
        query = query.eq('event_type', eventType);
      }

      const { data, error } = await query;

      if (error) {
        this.handleError('getRecentLogs', error);
      }

      return (data as ProcessingLog[]) || [];
    } catch (error) {
      this.handleError('getRecentLogs', error);
    }
  }
}

// Unit of Work pattern for transactions
export class DatabaseUnitOfWork {
  private clientRepo: ClientRepository;
  private emailRepo: EmailRepository;
  private invoiceRepo: InvoiceRepository;
  private logRepo: ProcessingLogRepository;

  constructor() {
    this.clientRepo = new ClientRepository();
    this.emailRepo = new EmailRepository();
    this.invoiceRepo = new InvoiceRepository();
    this.logRepo = new ProcessingLogRepository();
  }

  get clients(): ClientRepository {
    return this.clientRepo;
  }

  get emails(): EmailRepository {
    return this.emailRepo;
  }

  get invoices(): InvoiceRepository {
    return this.invoiceRepo;
  }

  get logs(): ProcessingLogRepository {
    return this.logRepo;
  }

  // Complex operations that span multiple repositories
  async processEmailWithInvoices(
    email: Partial<Email>,
    invoices: Partial<Invoice>[]
  ): Promise<{ email: Email; invoices: Invoice[] }> {
    try {
      // Create email record
      const createdEmail = await this.emailRepo.create(email);

      // Create invoice records
      const invoicesWithEmailId = invoices.map(inv => ({
        ...inv,
        email_id: createdEmail.id
      }));
      const createdInvoices = await this.invoiceRepo.createMultiple(invoicesWithEmailId);

      // Log the processing
      await this.logRepo.logEvent(createdEmail.id, 'email_processed', {
        invoice_count: createdInvoices.length
      });

      // Update email status
      const updatedEmail = await this.emailRepo.updateProcessingStatus(
        createdEmail.id,
        'completed'
      );

      return {
        email: updatedEmail,
        invoices: createdInvoices
      };
    } catch (error) {
      logger.error('Failed to process email with invoices:', error);
      throw error;
    }
  }

  async getEmailWithDetails(emailId: string): Promise<{
    email: Email | null;
    invoices: Invoice[];
    logs: ProcessingLog[];
  }> {
    const [email, invoices, logs] = await Promise.all([
      this.emailRepo.findById(emailId),
      this.invoiceRepo.findByEmailId(emailId),
      this.logRepo.findByEmailId(emailId)
    ]);

    return { email, invoices, logs };
  }

  async getClientDashboardData(clientId: string): Promise<{
    client: Client | null;
    recentEmails: Email[];
    totalEmails: number;
    pendingEmails: number;
    failedEmails: number;
  }> {
    const [client, recentEmails, pending, failed] = await Promise.all([
      this.clientRepo.findById(clientId),
      this.emailRepo.getRecentEmails(clientId, 48),
      this.emailRepo.findByClientId(clientId, { status: 'pending' }),
      this.emailRepo.findByClientId(clientId, { status: 'failed' })
    ]);

    return {
      client,
      recentEmails,
      totalEmails: recentEmails.length,
      pendingEmails: pending.total,
      failedEmails: failed.total
    };
  }
}

// Export singleton instance
export const db = new DatabaseUnitOfWork();

// Export repositories for direct access if needed
export default {
  db,
  ClientRepository,
  EmailRepository,
  DocumentRepository,
  InvoiceRepository,
  ProcessingLogRepository,
  DatabaseUnitOfWork,
  DatabaseError
};