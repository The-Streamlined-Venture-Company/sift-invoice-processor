import { supabase } from '../utils/supabaseServer.js';
import { processWithMistralOCR } from './mistralOCRService.js';
import { addToGoogleSheet } from './googleSheetsService.js';
import { logProcessingEvent, EventTypes } from './loggingService.js';
import { extractInvoiceFiles, isZipFile, getZipInfo } from '../utils/zipHandler.js';
import { 
  normalizeInvoiceData, 
  createInvoiceRecord, 
  processMultipleInvoices,
  isValidInvoice,
  createInvoiceSummary 
} from '../utils/invoiceProcessor.js';

import type {
  EmailData,
  ProcessedEmail,
  EmailAttachment,
  Client,
  AIConfig,
  ExtractedData,
  ProcessedInvoice,
  InvoiceData,
  ProcessingUsage
} from '../types/email';

/**
 * Main entry point for processing incoming emails
 */
export async function processIncomingEmail(
  emailData: EmailData, 
  agentmailInbox: string, 
  existingEmailId?: string
): Promise<ProcessedEmail> {
  try {
    // Get client configuration
    const client = await getClientByInbox(agentmailInbox);
    
    // Get or create email record
    const emailRecord = existingEmailId 
      ? await getExistingEmailRecord(existingEmailId)
      : await createEmailRecord(emailData, client);
    
    // Process email asynchronously
    processEmailAsync(emailRecord.id, emailData, client);
    
    return emailRecord;
  } catch (error) {
    console.error('Error processing incoming email:', error);
    throw error;
  }
}

/**
 * Get client by agentmail inbox
 */
async function getClientByInbox(agentmailInbox: string): Promise<Client> {
  const { data: client, error } = await supabase
    .from('clients')
    .select('*')
    .eq('agentmail_inbox', agentmailInbox)
    .single();

  if (error || !client) {
    throw new Error(`Client not found for inbox: ${agentmailInbox}`);
  }

  return client;
}

/**
 * Get existing email record
 */
async function getExistingEmailRecord(emailId: string): Promise<ProcessedEmail> {
  const { data: email, error } = await supabase
    .from('processed_emails')
    .select('*')
    .eq('id', emailId)
    .single();
  
  if (error || !email) {
    throw new Error(`Email record ${emailId} not found`);
  }
  
  return email;
}

/**
 * Create new email record with duplicate detection
 */
async function createEmailRecord(emailData: EmailData, client: Client): Promise<ProcessedEmail> {
  // Check for duplicates
  const { data: existingBySubject } = await supabase
    .from('processed_emails')
    .select('id')
    .eq('client_id', client.id)
    .eq('email_subject', emailData.subject)
    .single();
  
  if (existingBySubject) {
    console.log(`⚠️ Email already processed: ${emailData.subject}`);
    return existingBySubject as ProcessedEmail;
  }
  
  // Extract thread subject
  const threadSubject = extractThreadSubject(emailData.subject);
  
  // Create new record
  const { data: newRecord, error } = await supabase
    .from('processed_emails')
    .insert({
      client_id: client.id,
      email_subject: emailData.subject,
      thread_subject: threadSubject,
      email_from: emailData.from,
      email_message_id: emailData.messageId || emailData.message_id || null,
      processing_status: 'processing'
    })
    .select()
    .single();

  if (error) throw error;
  
  // Log email received
  await logProcessingEvent(
    newRecord.id, 
    EventTypes.EMAIL_RECEIVED,
    `Email received from ${emailData.from}`,
    { 
      subject: emailData.subject,
      attachments: emailData.attachments?.length || 0
    }
  );
  
  return newRecord;
}

/**
 * Extract clean thread subject for grouping
 */
export function extractThreadSubject(subject: string): string {
  let threadSubject = subject.replace(/^(fwd:\s*)+/gi, '');
  
  // Remove invoice-related suffixes
  threadSubject = threadSubject.replace(/ - (Invoice_|invoice_|INV-|Invoice |invoice ).*$/i, '');
  
  // Remove file extension suffixes
  threadSubject = threadSubject.replace(/ - [^-]*\.(pdf|xlsx|xls|doc|docx).*$/i, '');
  
  return threadSubject.trim();
}

/**
 * Process email asynchronously
 */
async function processEmailAsync(
  emailId: string, 
  emailData: EmailData, 
  client: Client
): Promise<void> {
  try {
    // Log processing started
    await logProcessingEvent(
      emailId,
      EventTypes.PROCESSING_STARTED,
      'Processing started',
      { subject: emailData.subject }
    );
    
    // Process attachments
    const attachments = await processAttachments(emailData.attachments || []);
    
    // Check if we have PDFs to process
    const pdfAttachments = attachments.filter(a => a.mimetype === 'application/pdf');
    
    if (pdfAttachments.length === 0) {
      await handleNoPDFs(emailId, emailData);
      return;
    }
    
    // Get AI configuration
    const aiConfig = await getAIConfig(client.id);
    
    // Process PDFs with Mistral OCR
    const extractedData = await processPDFsWithOCR(
      emailId,
      pdfAttachments,
      aiConfig,
      client
    );
    
    // Handle extraction results
    await handleExtractionResults(
      emailId,
      emailData,
      extractedData,
      client,
      aiConfig
    );
    
  } catch (error: any) {
    await handleProcessingError(emailId, emailData, error);
  }
}

/**
 * Process attachments, extracting from ZIPs if needed
 */
async function processAttachments(attachments: EmailAttachment[]): Promise<EmailAttachment[]> {
  const processedAttachments: EmailAttachment[] = [];
  
  for (const attachment of attachments) {
    if (isZipAttachment(attachment)) {
      const extracted = await extractFromZip(attachment);
      processedAttachments.push(...extracted);
    } else {
      processedAttachments.push(attachment);
    }
  }
  
  return processedAttachments;
}

/**
 * Check if attachment is a ZIP file
 */
function isZipAttachment(attachment: EmailAttachment): boolean {
  return attachment.mimetype === 'application/zip' || 
         attachment.mimetype === 'application/x-zip-compressed' ||
         attachment.filename?.toLowerCase().endsWith('.zip') ||
         (attachment.buffer && isZipFile(attachment.buffer));
}

/**
 * Extract files from ZIP attachment
 */
async function extractFromZip(zipAttachment: EmailAttachment): Promise<EmailAttachment[]> {
  console.log(`📦 Extracting ZIP: ${zipAttachment.filename}`);
  
  try {
    const zipInfo = getZipInfo(zipAttachment.buffer);
    if (zipInfo) {
      await logProcessingEvent(
        '', // We don't have emailId in this context
        EventTypes.ATTACHMENT_RECEIVED,
        `ZIP file received: ${zipAttachment.filename}`,
        { filename: zipAttachment.filename, contents: zipInfo }
      );
    }
    
    const extractedFiles = extractInvoiceFiles(zipAttachment.buffer, zipAttachment.filename);
    
    return extractedFiles.map(file => ({
      filename: file.filename,
      mimetype: file.contentType,
      buffer: file.content,
      size: file.size,
      fromZip: zipAttachment.filename
    }));
  } catch (error) {
    console.error(`Failed to extract ZIP ${zipAttachment.filename}:`, error);
    return [];
  }
}

/**
 * Handle case when no PDFs are found
 */
async function handleNoPDFs(emailId: string, emailData: EmailData): Promise<void> {
  console.warn('⚠️ No PDFs found in email');
  
  const invoiceKeywords = ['invoice', 'bill', 'payment', 'certificate', 'statement'];
  const hasInvoiceKeyword = invoiceKeywords.some(keyword => 
    emailData.subject?.toLowerCase().includes(keyword)
  );
  
  if (hasInvoiceKeyword) {
    await supabase
      .from('processed_emails')
      .update({
        processing_status: 'failed',
        error_message: 'No attachments found. Invoice emails require PDF attachments.'
      })
      .eq('id', emailId);
      
    await logProcessingEvent(
      emailId,
      EventTypes.PROCESSING_FAILED,
      'No attachments found in invoice email',
      { subject: emailData.subject }
    );
  }
}

/**
 * Get AI configuration for client
 */
async function getAIConfig(clientId: string): Promise<AIConfig> {
  const { data: aiConfig } = await supabase
    .from('ai_configs')
    .select('*')
    .eq('client_id', clientId)
    .single();
  
  const { data: clientWithFields } = await supabase
    .from('clients')
    .select('custom_fields')
    .eq('id', clientId)
    .single();
  
  return {
    ...aiConfig,
    client_id: clientId,
    custom_fields: clientWithFields?.custom_fields || []
  };
}

/**
 * Process PDFs with Mistral OCR
 */
async function processPDFsWithOCR(
  emailId: string,
  pdfAttachments: EmailAttachment[],
  aiConfig: AIConfig,
  client: Client
): Promise<ExtractedData> {
  console.log(`🎯 Processing ${pdfAttachments.length} PDFs with Sift AI`);
  
  let totalUsage: ProcessingUsage = {
    ocrPages: 0,
    ocrCost: 0,
    extractionTokens: 0,
    extractionCost: 0,
    totalCost: 0
  };
  
  // Log AI processing started
  await logProcessingEvent(
    emailId,
    EventTypes.AI_PROCESSING_STARTED,
    `Processing ${pdfAttachments.length} PDFs with Sift AI`,
    { files: pdfAttachments.map(p => p.filename) }
  );
  
  if (pdfAttachments.length === 1) {
    // Single PDF processing
    return await processSinglePDF(
      emailId,
      pdfAttachments[0],
      aiConfig,
      totalUsage
    );
  } else {
    // Multiple PDFs processing
    return await processMultiplePDFs(
      emailId,
      pdfAttachments,
      aiConfig,
      totalUsage
    );
  }
}

/**
 * Process single PDF
 */
async function processSinglePDF(
  emailId: string,
  pdf: EmailAttachment,
  aiConfig: AIConfig,
  usage: ProcessingUsage
): Promise<ExtractedData> {
  const ocrResult = await processWithMistralOCR(
    pdf.buffer,
    pdf.filename,
    { customFields: aiConfig.custom_fields }
  );
  
  if (ocrResult.usage) {
    Object.assign(usage, ocrResult.usage);
  }
  
  if (ocrResult.success && ocrResult.invoices && ocrResult.invoices.length > 0) {
    if (ocrResult.invoices.length === 1) {
      // Single invoice
      const invoice = ocrResult.invoices[0];
      const normalized = normalizeInvoiceData(invoice);
      return {
        data: normalized,
        confidence: invoice.confidence || 95,
        confidence_explanation: invoice.confidence_explanation || 'Extracted with Sift AI Premium',
        model: 'mistral-ocr-latest',
        method: 'ocr'
      };
    } else {
      // Multiple invoices in single PDF
      const processedInvoices = processMultipleInvoices(
        ocrResult.invoices,
        pdf.filename
      );
      return {
        multiple_invoices: true,
        invoice_count: processedInvoices.length,
        invoices: processedInvoices,
        confidence: 95
      };
    }
  }
  
  // No invoices found
  return {
    data: {
      description: 'No invoices found in document'
    },
    confidence: 0,
    confidence_explanation: 'Document does not appear to contain invoice data',
    no_invoices_found: true
  };
}

/**
 * Process multiple PDFs
 */
async function processMultiplePDFs(
  emailId: string,
  pdfs: EmailAttachment[],
  aiConfig: AIConfig,
  usage: ProcessingUsage
): Promise<ExtractedData> {
  const allInvoices: ProcessedInvoice[] = [];
  
  for (const pdf of pdfs) {
    const ocrResult = await processWithMistralOCR(
      pdf.buffer,
      pdf.filename,
      { customFields: aiConfig.custom_fields }
    );
    
    if (ocrResult.success && ocrResult.invoices) {
      const processedFromPdf = processMultipleInvoices(
        ocrResult.invoices,
        pdf.filename
      );
      allInvoices.push(...processedFromPdf);
    }
    
    if (ocrResult.usage) {
      usage.ocrPages += ocrResult.usage.ocrPages || 0;
      usage.ocrCost += ocrResult.usage.ocrCost || 0;
      usage.extractionTokens += ocrResult.usage.extractionTokens || 0;
      usage.extractionCost += ocrResult.usage.extractionCost || 0;
      usage.totalCost += ocrResult.usage.totalCost || 0;
    }
  }
  
  if (allInvoices.length > 0) {
    return {
      multiple_invoices: true,
      invoice_count: allInvoices.length,
      invoices: allInvoices,
      confidence: 95
    };
  }
  
  return {
    data: {
      description: 'No invoices found in documents'
    },
    confidence: 0,
    confidence_explanation: 'Documents do not appear to contain invoice data',
    no_invoices_found: true
  };
}

/**
 * Handle extraction results
 */
async function handleExtractionResults(
  emailId: string,
  emailData: EmailData,
  extractedData: ExtractedData,
  client: Client,
  aiConfig: AIConfig
): Promise<void> {
  // Handle no invoices found
  if (extractedData.no_invoices_found) {
    await markAsCompleted(emailId, extractedData, 'No invoices found');
    return;
  }
  
  // Handle multiple invoices
  if (extractedData.multiple_invoices && extractedData.invoices) {
    await processMultipleInvoiceRecords(
      emailId,
      emailData,
      extractedData,
      client,
      aiConfig
    );
    return;
  }
  
  // Handle single invoice
  if (isValidInvoice(extractedData)) {
    await updateEmailWithInvoice(emailId, extractedData);
    
    // Export to Google Sheets if configured
    if (shouldExportToSheets(client, extractedData, aiConfig)) {
      await addToGoogleSheet(
        client.google_sheet_id!,
        extractedData.data!,
        client.sheet_settings
      );
    }
    
    await logProcessingEvent(
      emailId,
      EventTypes.PROCESSING_COMPLETED,
      'Invoice processing completed successfully',
      {
        vendor: extractedData.data?.vendor,
        total: extractedData.data?.total,
        confidence: extractedData.confidence,
        invoice_number: extractedData.data?.invoice_number
      }
    );
  } else {
    await markAsFailed(emailId, extractedData, 'Invalid invoice data');
  }
}

/**
 * Process multiple invoice records
 */
async function processMultipleInvoiceRecords(
  emailId: string,
  emailData: EmailData,
  extractedData: ExtractedData,
  client: Client,
  aiConfig: AIConfig
): Promise<void> {
  console.log(`📄 Processing ${extractedData.invoice_count} invoices from the same email`);
  
  await logProcessingEvent(
    emailId,
    EventTypes.MULTIPLE_INVOICES_DETECTED,
    `Detected ${extractedData.invoice_count} invoices`,
    { invoices: extractedData.invoices?.map(i => ({ 
      filename: i.filename,
      vendor: i.data.vendor,
      invoice_number: i.data.invoice_number
    }))}
  );
  
  // Process each invoice
  for (const invoice of extractedData.invoices || []) {
    await createSeparateInvoiceRecord(
      emailData,
      invoice,
      client,
      aiConfig
    );
  }
  
  // Update original email record
  await supabase
    .from('processed_emails')
    .update({
      processing_status: 'completed',
      extracted_data: { 
        multiple_invoices: true,
        invoice_count: extractedData.invoice_count,
        invoices_processed: extractedData.invoices?.map(i => i.filename)
      }
    })
    .eq('id', emailId);
}

/**
 * Create separate invoice record
 */
async function createSeparateInvoiceRecord(
  emailData: EmailData,
  invoice: ProcessedInvoice,
  client: Client,
  aiConfig: AIConfig
): Promise<void> {
  const threadSubject = extractThreadSubject(emailData.subject);
  const subjectWithFile = `${emailData.subject} - ${invoice.filename}`;
  
  // Check for duplicates
  const { data: existingEmail } = await supabase
    .from('processed_emails')
    .select('id')
    .eq('client_id', client.id)
    .eq('email_subject', subjectWithFile)
    .single();
  
  if (existingEmail) {
    console.log(`⚠️ Skipping duplicate: ${subjectWithFile}`);
    return;
  }
  
  // Create new record
  const { data: newEmail } = await supabase
    .from('processed_emails')
    .insert({
      client_id: client.id,
      email_subject: subjectWithFile,
      thread_subject: threadSubject,
      email_from: emailData.from,
      email_body: emailData.body || '',
      attachments: [{
        filename: invoice.filename,
        mimetype: 'application/pdf'
      }],
      processing_status: 'completed',
      extracted_data: {
        data: invoice.data,
        confidence: invoice.confidence,
        confidence_explanation: invoice.confidence_explanation,
        confidence_issues: invoice.confidence_issues
      },
      confidence_score: invoice.confidence,
      processed_at: new Date().toISOString(),
      // Extract top-level fields
      vendor: invoice.data?.vendor || invoice.data?.vendor_name,
      total: invoice.data?.total || invoice.data?.total_amount,
      currency: invoice.data?.currency,
      invoice_number: invoice.data?.invoice_number,
      invoice_date: invoice.data?.invoice_date,
      account_number: extractAccountNumber(invoice.data),
      bank: extractBankName(invoice.data),
      sort_code: invoice.data?.sort_code,
      swift_code: invoice.data?.swift_code,
      country: invoice.data?.country,
      description: invoice.data?.description,
      customer_name: invoice.data?.customer_name,
      customer_address: invoice.data?.customer_address
    })
    .select()
    .single();
  
  // Export to Google Sheets if configured
  if (newEmail && shouldExportToSheets(client, { ...invoice, confidence: invoice.confidence }, aiConfig)) {
    await addToGoogleSheet(
      client.google_sheet_id!,
      invoice.data,
      client.sheet_settings
    );
  }
}

/**
 * Helper functions
 */
function extractAccountNumber(data: InvoiceData): string | null {
  const value = data?.bank_account_number || data?.account_number;
  return value && value !== 'NOTFOUND' ? value : null;
}

function extractBankName(data: InvoiceData): string | null {
  const value = data?.bank_name || data?.bank;
  return value && value !== 'NOTFOUND' ? value : null;
}

function shouldExportToSheets(
  client: Client,
  extractedData: ExtractedData,
  aiConfig: AIConfig
): boolean {
  return !!(
    client.google_sheet_id && 
    extractedData.confidence >= (aiConfig?.confidence_threshold || 85)
  );
}

async function updateEmailWithInvoice(
  emailId: string,
  extractedData: ExtractedData
): Promise<void> {
  await supabase
    .from('processed_emails')
    .update({
      extracted_data: extractedData,
      processing_status: 'completed',
      confidence_score: extractedData.confidence,
      confidence_explanation: extractedData.confidence < 100 ? extractedData.confidence_explanation : null,
      // Extract top-level fields
      vendor: extractedData.data?.vendor,
      total: extractedData.data?.total,
      currency: extractedData.data?.currency,
      invoice_number: extractedData.data?.invoice_number,
      invoice_date: extractedData.data?.invoice_date,
      account_number: extractAccountNumber(extractedData.data!),
      bank: extractBankName(extractedData.data!),
      sort_code: extractedData.data?.sort_code,
      swift_code: extractedData.data?.swift_code,
      country: extractedData.data?.country,
      description: extractedData.data?.description,
      customer_name: extractedData.data?.customer_name,
      customer_address: extractedData.data?.customer_address
    })
    .eq('id', emailId);
}

async function markAsCompleted(
  emailId: string,
  extractedData: ExtractedData,
  message: string
): Promise<void> {
  await supabase
    .from('processed_emails')
    .update({
      extracted_data: extractedData.data,
      processing_status: 'completed',
      confidence_score: 0,
      confidence_explanation: extractedData.confidence_explanation || message
    })
    .eq('id', emailId);
  
  await logProcessingEvent(
    emailId,
    EventTypes.PROCESSING_COMPLETED,
    message,
    { document_type: 'Non-invoice document' }
  );
}

async function markAsFailed(
  emailId: string,
  extractedData: ExtractedData,
  message: string
): Promise<void> {
  await supabase
    .from('processed_emails')
    .update({
      extracted_data: extractedData.data,
      processing_status: 'failed',
      confidence_score: extractedData.confidence,
      error_message: `${message}. Confidence: ${extractedData.confidence}%. ${extractedData.confidence_explanation || ''}`
    })
    .eq('id', emailId);
  
  await logProcessingEvent(
    emailId,
    EventTypes.PROCESSING_FAILED,
    message,
    {
      vendor: extractedData.data?.vendor,
      total: extractedData.data?.total,
      confidence: extractedData.confidence,
      reason: 'Missing required fields'
    }
  );
}

async function handleProcessingError(
  emailId: string,
  emailData: EmailData,
  error: Error
): Promise<void> {
  console.error('Error in async email processing:', error);
  
  const errorDetails = {
    error: error.message,
    timestamp: new Date().toISOString(),
    stack: error.stack,
    attachmentCount: emailData?.attachments?.length || 0
  };
  
  await supabase
    .from('processed_emails')
    .update({
      processing_status: 'failed',
      extracted_data: errorDetails,
      error_message: error.message
    })
    .eq('id', emailId);
  
  await logProcessingEvent(
    emailId,
    EventTypes.PROCESSING_FAILED,
    'Processing failed with error',
    errorDetails
  );
}

/**
 * Reprocess an email
 */
export async function reprocessEmail(
  emailId: string,
  clientId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const { data: email, error } = await supabase
      .from('processed_emails')
      .select('*')
      .eq('id', emailId)
      .eq('client_id', clientId)
      .single();

    if (error) throw error;

    await supabase
      .from('processed_emails')
      .update({ processing_status: 'reprocessing' })
      .eq('id', emailId);

    // Note: Full reprocessing logic would go here
    // For now, just marking as reprocessing

    return { success: true, message: 'Reprocessing initiated' };
  } catch (error: any) {
    console.error('Error reprocessing email:', error);
    throw error;
  }
}