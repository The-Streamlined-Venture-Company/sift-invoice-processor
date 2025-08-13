/**
 * Google Sheets Service Types
 */

export interface SheetSettings {
  sheetName?: string;
  headerRow?: number;
  columnMapping?: Record<string, string>;
  dateFormat?: string;
  currencyFormat?: string;
  columns?: string[];
}

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  credentials?: any; // Google Service Account credentials
  sheetSettings?: SheetSettings;
}

export interface SheetRow {
  [key: string]: any;
}

export interface SheetUpdateResult {
  success: boolean;
  updatedRows?: number;
  updatedRange?: string;
  error?: string;
  message?: string;
  skipped?: boolean;
}

export interface GoogleServiceAccount {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
  auth_provider_x509_cert_url: string;
  client_x509_cert_url: string;
}

export interface CreateSpreadsheetResult {
  success: boolean;
  spreadsheetId?: string;
  url?: string;
  message?: string;
  error?: string;
}

export interface ConnectionTestResult {
  success: boolean;
  configured: boolean;
  message: string;
}

export interface AppendDataOptions {
  valueInputOption?: 'RAW' | 'USER_ENTERED';
  insertDataOption?: 'OVERWRITE' | 'INSERT_ROWS';
}