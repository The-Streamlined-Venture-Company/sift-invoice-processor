/**
 * Mistral AI Service Types
 */

export interface MistralOCROptions {
  customFields?: Array<{
    id: string;
    name: string;
    description?: string;
    type?: string;
  }>;
}

export interface OCRResponse {
  success: boolean;
  text?: string;
  pages?: Array<{
    page_number: number;
    content: string;
  }>;
  usageInfo?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
  error?: string;
}

export interface MistralInvoice {
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  vendor?: string;
  vendor_name?: string;
  vendor_address?: string;
  customer_name?: string;
  customer_address?: string;
  customer_reference?: string;
  total?: number;
  total_amount?: number;
  subtotal?: number;
  tax?: number;
  tax_amount?: number;
  currency?: string;
  payment_terms?: string;
  description?: string;
  
  // Banking fields
  bank_account_number?: string;
  account_number?: string;
  bank_name?: string;
  bank?: string;
  sort_code?: string;
  swift_code?: string;
  iban?: string;
  
  // Additional fields
  country?: string;
  line_items?: Array<{
    description: string;
    quantity?: number;
    unit_price?: number;
    total?: number;
  }>;
  
  // Custom fields
  custom_fields?: Record<string, any>;
  
  // Metadata
  confidence?: number;
  confidence_explanation?: string;
  confidence_issues?: string[];
}

export interface MistralOCRResult {
  success: boolean;
  invoices?: MistralInvoice[];
  usage?: {
    ocrPages: number;
    ocrCost: number;
    extractionTokens: number;
    extractionCost: number;
    totalCost: number;
  };
  error?: string;
  processingTime?: number;
  pageCount?: number;
}

export interface ExtractionResult {
  invoices: MistralInvoice[];
  confidence: number;
  confidence_explanation?: string;
}

export interface VisionProcessingOptions {
  useVision?: boolean;
  maxPages?: number;
}