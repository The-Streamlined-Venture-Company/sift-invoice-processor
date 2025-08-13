/**
 * Centralized Configuration Service
 * Manages all application configuration in one place
 */

import dotenv from 'dotenv';
dotenv.config();

export interface DatabaseConfig {
  url: string;
  anonKey: string;
  serviceKey: string;
}

export interface MistralConfig {
  apiKey: string;
  ocrModel: string;
  extractionModel: string;
  visionModel: string;
  ocrCostPerPage: number;
  extractionCostPerMillionTokens: number;
  maxChunkSize: number;
  maxRetries: number;
  retryDelay: number;
}

export interface EmailConfig {
  agentmailApiKey: string;
  agentmailInbox: string;
  webhookSecret: string;
  webhookUrl: string;
  allowedSenders: string[];
  pollingInterval: number;
}

export interface GoogleSheetsConfig {
  serviceAccountPath: string;
  defaultConfidenceThreshold: number;
  scopes: string[];
  testSpreadsheetId?: string;
}

export interface ProcessingConfig {
  maxFileSize: number; // in MB
  supportedImageTypes: string[];
  supportedDocumentTypes: string[];
  invoiceKeywords: string[];
  defaultConfidence: number;
}

export interface AppConfig {
  env: 'development' | 'production' | 'test';
  port: number;
  apiUrl: string;
  database: DatabaseConfig;
  mistral: MistralConfig;
  email: EmailConfig;
  sheets: GoogleSheetsConfig;
  googleSheets: GoogleSheetsConfig; // Alias for compatibility
  processing: ProcessingConfig;
}

class ConfigurationService {
  private static instance: AppConfig | null = null;

  /**
   * Get configuration instance
   */
  static getConfig(): AppConfig {
    if (!ConfigurationService.instance) {
      ConfigurationService.instance = ConfigurationService.loadConfig();
    }
    return ConfigurationService.instance;
  }

  /**
   * Load configuration from environment
   */
  private static loadConfig(): AppConfig {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    
    return {
      env: (process.env.NODE_ENV as any) || 'development',
      port: parseInt(process.env.PORT || '3001'),
      apiUrl: process.env.VITE_API_URL || 'http://localhost:3001',
      
      database: {
        url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
        anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
        serviceKey: process.env.SUPABASE_SERVICE_KEY || ''
      },
      
      mistral: {
        apiKey: process.env.MISTRAL_API_KEY || '',
        ocrModel: 'mistral-ocr-latest',
        extractionModel: 'mistral-small-latest',
        visionModel: 'pixtral-latest',
        ocrCostPerPage: 0.001, // $1 per 1000 pages
        extractionCostPerMillionTokens: 0.15, // $0.15 per 1M tokens
        maxChunkSize: 15000, // characters
        maxRetries: 3,
        retryDelay: 3000 // milliseconds
      },
      
      email: {
        agentmailApiKey: process.env.AGENTMAIL_API_KEY || '',
        agentmailInbox: process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to',
        webhookSecret: process.env.AGENTMAIL_WEBHOOK_SECRET || '',
        webhookUrl: process.env.AGENTMAIL_WEBHOOK_URL || 'https://sift.is/webhook/agentmail',
        allowedSenders: process.env.ALLOWED_SENDERS 
          ? process.env.ALLOWED_SENDERS.split(',').map(s => s.trim().toLowerCase())
          : [],
        pollingInterval: parseInt(process.env.DEV_POLL_INTERVAL || '30000')
      },
      
      sheets: {
        serviceAccountPath: process.env.GOOGLE_SERVICE_ACCOUNT_PATH || './google-service-account.json',
        defaultConfidenceThreshold: 85,
        scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
        testSpreadsheetId: process.env.GOOGLE_SHEETS_TEST_ID
      },
      
      googleSheets: {
        serviceAccountPath: process.env.GOOGLE_SERVICE_ACCOUNT_PATH || './google-service-account.json',
        defaultConfidenceThreshold: 85,
        scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
        testSpreadsheetId: process.env.GOOGLE_SHEETS_TEST_ID
      },
      
      processing: {
        maxFileSize: 50, // MB
        supportedImageTypes: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.tif'],
        supportedDocumentTypes: ['.pdf', '.xlsx', '.xls', '.doc', '.docx'],
        invoiceKeywords: ['invoice', 'bill', 'payment', 'certificate', 'statement'],
        defaultConfidence: 95
      }
    };
  }

  /**
   * Validate configuration
   */
  static validateConfig(): { valid: boolean; errors: string[] } {
    const config = ConfigurationService.getConfig();
    const errors: string[] = [];

    // Check required fields
    if (!config.database.url) errors.push('Missing SUPABASE_URL');
    if (!config.database.serviceKey) errors.push('Missing SUPABASE_SERVICE_KEY');
    if (!config.mistral.apiKey) errors.push('Missing MISTRAL_API_KEY');
    if (!config.email.agentmailApiKey) errors.push('Missing AGENTMAIL_API_KEY');

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Get a specific configuration value
   */
  static get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return ConfigurationService.getConfig()[key];
  }

  /**
   * Check if running in development
   */
  static isDevelopment(): boolean {
    return ConfigurationService.getConfig().env === 'development';
  }

  /**
   * Check if running in production
   */
  static isProduction(): boolean {
    return ConfigurationService.getConfig().env === 'production';
  }

  /**
   * Get all allowed origins for CORS
   */
  static getAllowedOrigins(): string[] {
    const isDev = ConfigurationService.isDevelopment();
    
    if (isDev) {
      return [
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:5176',
        'http://localhost:5177',
        'file://',
        'null'
      ];
    }
    
    return [
      'https://sift.is',
      'https://www.sift.is'
    ];
  }

  /**
   * Log configuration (sanitized)
   */
  static logConfig(): void {
    const config = ConfigurationService.getConfig();
    
    console.log('🔧 Configuration Loaded:');
    console.log(`   Environment: ${config.env}`);
    console.log(`   Port: ${config.port}`);
    console.log(`   Database: ${config.database.url ? '✅ Configured' : '❌ Missing'}`);
    console.log(`   Mistral AI: ${config.mistral.apiKey ? '✅ Configured' : '❌ Missing'}`);
    console.log(`   AgentMail: ${config.email.agentmailApiKey ? '✅ Configured' : '❌ Missing'}`);
    console.log(`   Google Sheets: ${config.sheets.serviceAccountPath}`);
    console.log(`   Allowed Senders: ${config.email.allowedSenders.length} configured`);
    
    const validation = ConfigurationService.validateConfig();
    if (!validation.valid) {
      console.error('⚠️ Configuration errors:');
      validation.errors.forEach(err => console.error(`   - ${err}`));
    }
  }
}

// Export singleton instance methods
export const Config = ConfigurationService;
export const getConfig = () => ConfigurationService.getConfig();
export const validateConfig = () => ConfigurationService.validateConfig();
export const isDevelopment = () => ConfigurationService.isDevelopment();
export const isProduction = () => ConfigurationService.isProduction();