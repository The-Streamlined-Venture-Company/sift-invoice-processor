import { supabase } from '../utils/supabaseServer.js';
// Removed OpenAI and Anthropic imports - using only Mistral
import { processWithMistralOCR } from './mistralOCRService.js';
import { addToGoogleSheet } from './googleSheetsService.js';
// Removed convertPDFToImages - only using Mistral OCR
import { logProcessingEvent, EventTypes } from './loggingService.js';
import { extractInvoiceFiles, isZipFile, getZipInfo } from '../utils/zipHandler.js';
import { 
  normalizeInvoiceData, 
  createInvoiceRecord, 
  processMultipleInvoices,
  isValidInvoice,
  createInvoiceSummary 
} from '../utils/invoiceProcessor.js';

export const processIncomingEmail = async (emailData, agentmailInbox, existingEmailId = null) => {
  try {
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('*')
      .eq('agentmail_inbox', agentmailInbox)
      .single();

    if (clientError || !client) {
      throw new Error('Client not found for inbox: ' + agentmailInbox);
    }

    let emailRecord;
    
    // If we already have an email record (created by webhook), use it
    if (existingEmailId) {
      const { data: existing, error: fetchError } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('id', existingEmailId)
        .single();
      
      if (fetchError || !existing) {
        throw new Error(`Email record ${existingEmailId} not found`);
      }
      
      emailRecord = existing;
    } else {
      // Create new record if none exists
      // First check if this email subject already exists to prevent duplicates
      const { data: existingBySubject } = await supabase
        .from('processed_emails')
        .select('id')
        .eq('client_id', client.id)
        .eq('email_subject', emailData.subject)
        .single();
      
      if (existingBySubject) {
        console.log(`⚠️ Email already processed: ${emailData.subject}`);
        return existingBySubject; // Return existing record instead of creating duplicate
      }
      
      // Extract the base thread subject (without PDF filenames or invoice numbers)
      let threadSubject = emailData.subject.replace(/^(fwd:\s*)+/gi, '');
      
      // Remove everything after " - Invoice_" or similar patterns
      threadSubject = threadSubject.replace(/ - (Invoice_|invoice_|INV-|Invoice |invoice ).*$/i, '');
      
      // Remove everything after the last dash if it contains a file extension
      threadSubject = threadSubject.replace(/ - [^-]*\.(pdf|xlsx|xls|doc|docx).*$/i, '');
      
      threadSubject = threadSubject.trim();
      
      const { data: newRecord, error: emailError } = await supabase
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

      if (emailError) throw emailError;
      
      emailRecord = newRecord;
      
      // Log email received (only if creating new record)
      await logProcessingEvent(
        emailRecord.id, 
        EventTypes.EMAIL_RECEIVED,
        `Email received from ${emailData.from}`,
        { 
          subject: emailData.subject,
          attachments: emailData.attachments?.length || 0,
          inbox: agentmailInbox
        }
      );
    }

    processEmailAsync(emailRecord.id, emailData, client);

    return emailRecord;
  } catch (error) {
    console.error('Error processing incoming email:', error);
    throw error;
  }
};

const processEmailAsync = async (emailId, emailData, client) => {
  try {
    // Log processing started
    await logProcessingEvent(
      emailId,
      EventTypes.PROCESSING_STARTED,
      'Processing started',
      { subject: emailData.subject }
    );
    let documentText = '';
    let documentImages = [];
    let pdfAttachments = [];

    // Always use Mistral OCR for PDFs
    const useMistralOCR = true;
    
    // CRITICAL: Check if attachments exist and are properly loaded
    if (!emailData.attachments || emailData.attachments.length === 0) {
      console.warn('⚠️ No attachments found in email data');
      console.warn('   Subject:', emailData.subject);
      console.warn('   From:', emailData.from);
      
      // If we expect attachments but don't have them, this is a problem
      // Check for invoice-related keywords in subject
      const invoiceKeywords = ['invoice', 'bill', 'payment', 'certificate', 'statement'];
      const hasInvoiceKeyword = invoiceKeywords.some(keyword => 
        emailData.subject && emailData.subject.toLowerCase().includes(keyword)
      );
      
      if (hasInvoiceKeyword) {
        // Mark as failed with clear error message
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
        
        return; // Exit early
      }
    }
    
    // Also check if we have attachments but no buffers (fetch failed)
    const attachmentsWithoutData = emailData.attachments?.filter(a => !a.buffer) || [];
    if (attachmentsWithoutData.length > 0) {
      console.error('❌ Attachments without data:', attachmentsWithoutData.map(a => a.filename));
      throw new Error(`Failed to fetch ${attachmentsWithoutData.length} attachment(s): ${attachmentsWithoutData.map(a => a.filename).join(', ')}`);
    }

    // Process ZIP files first - extract their contents
    const processedAttachments = [];
    for (const attachment of emailData.attachments || []) {
      // Check if it's a ZIP file
      if (attachment.mimetype === 'application/zip' || 
          attachment.mimetype === 'application/x-zip-compressed' ||
          attachment.filename?.toLowerCase().endsWith('.zip') ||
          (attachment.buffer && isZipFile(attachment.buffer))) {
        
        console.log(`📦 Found ZIP file: ${attachment.filename}`);
        
        // Get ZIP info for logging
        const zipInfo = getZipInfo(attachment.buffer);
        if (zipInfo) {
          console.log(`   Contents: ${zipInfo.pdfCount} PDFs, ${zipInfo.imageCount} images, ${zipInfo.otherCount} other files`);
          await logProcessingEvent(
            emailId,
            EventTypes.ATTACHMENT_RECEIVED,
            `ZIP file received: ${attachment.filename}`,
            { 
              filename: attachment.filename,
              contents: zipInfo
            }
          );
        }
        
        // Extract files from ZIP
        try {
          const extractedFiles = extractInvoiceFiles(attachment.buffer, attachment.filename);
          
          // Add extracted files as attachments
          for (const extractedFile of extractedFiles) {
            processedAttachments.push({
              filename: extractedFile.filename,
              mimetype: extractedFile.contentType,
              buffer: extractedFile.content,
              size: extractedFile.size,
              fromZip: attachment.filename
            });
          }
          
          console.log(`✅ Extracted ${extractedFiles.length} files from ${attachment.filename}`);
        } catch (error) {
          console.error(`❌ Failed to extract ZIP file ${attachment.filename}:`, error);
          await logProcessingEvent(
            emailId,
            EventTypes.ERROR,
            `Failed to extract ZIP file: ${attachment.filename}`,
            { error: error.message }
          );
        }
      } else {
        // Regular attachment, add to processed list
        processedAttachments.push(attachment);
      }
    }

    // Replace original attachments with processed ones (including extracted from ZIPs)
    if (processedAttachments.length > 0) {
      console.log(`📎 Total attachments to process: ${processedAttachments.length} (after ZIP extraction)`);
    }

    for (const attachment of processedAttachments) {
      if (attachment.mimetype === 'application/pdf') {
        // Always use Mistral OCR for PDFs  
        {
          // Store PDF for direct processing (Mistral OCR or Anthropic)
          pdfAttachments.push(attachment);
          const fromZipNote = attachment.fromZip ? ` (from ${attachment.fromZip})` : '';
          const provider = 'Sift AI';
          console.log(`📄 PDF queued for ${provider}: ${attachment.filename}${fromZipNote}`);
          await logProcessingEvent(
            emailId,
            EventTypes.PDF_DETECTED,
            `PDF detected: ${attachment.filename}${fromZipNote}`,
            { 
              filename: attachment.filename, 
              size: attachment.buffer?.length,
              fromZip: attachment.fromZip,
              provider: provider
            }
          );
        }
      } else if (attachment.mimetype.startsWith('image/')) {
        documentImages.push({
          type: attachment.mimetype,
          data: attachment.buffer.toString('base64')
        });
      }
    }

    if (!documentText && emailData.body) {
      documentText = emailData.body;
    }

    const { data: aiConfig } = await supabase
      .from('ai_configs')
      .select('*')
      .eq('client_id', client.id)
      .single();
    
    // Get custom fields configuration
    const { data: clientWithFields } = await supabase
      .from('clients')
      .select('custom_fields')
      .eq('id', client.id)
      .single();
    
    // Merge custom fields into AI config
    const enhancedAiConfig = {
      ...aiConfig,
      custom_fields: clientWithFields?.custom_fields || []
    };

    let extractedData;
    
    // Multi-layer fallback system for maximum reliability
    if (pdfAttachments.length > 0) {
      console.log(`🎯 Processing ${pdfAttachments.length} PDFs with Sift AI`);
      
      try {
        // Process all PDFs with Mistral OCR
        let totalUsage = {
          ocrPages: 0,
          ocrCost: 0,
          extractionTokens: 0,
          extractionCost: 0,
          totalCost: 0
        };
        
        if (pdfAttachments.length === 1) {
          // Single PDF
          await logProcessingEvent(
            emailId,
            EventTypes.AI_PROCESSING_STARTED,
            'Processing PDF with Sift AI',
            { filename: pdfAttachments[0].filename }
          );
          
          const ocrResult = await processWithMistralOCR(
            pdfAttachments[0].buffer, 
            pdfAttachments[0].filename,
            {
              customFields: enhancedAiConfig.custom_fields
            }
          );
          
          // Track usage for single PDF
          if (ocrResult.usage) {
            totalUsage = ocrResult.usage;
          }
          
          // Convert Mistral OCR result to expected format
          if (ocrResult.success && ocrResult.invoices && ocrResult.invoices.length > 0) {
            if (ocrResult.invoices.length === 1) {
              // Single invoice - normalize field names
              const invoice = ocrResult.invoices[0];
              const normalized = normalizeInvoiceData(invoice);
              extractedData = {
                data: normalized,
                confidence: invoice.confidence || 95,
                confidence_explanation: invoice.confidence_explanation || 'Extracted with Sift AI Premium',
                model: 'mistral-ocr-latest',
                method: 'ocr'
              };
            } else {
              // Multiple invoices detected in single PDF
              const processedInvoices = processMultipleInvoices(
                ocrResult.invoices, 
                pdfAttachments[0].filename
              );
              extractedData = {
                multiple_invoices: true,
                invoice_count: processedInvoices.length,
                invoices: processedInvoices
              };
            }
          } else {
            // No invoices found - this is not necessarily an error
            console.log('⚠️ No invoices detected in this document');
            extractedData = {
              data: {
                message: 'No invoices found in document',
                document_type: 'Non-invoice document'
              },
              confidence: 0,
              confidence_explanation: 'Document does not appear to contain invoice data',
              no_invoices_found: true
            };
          }
        } else {
          // Multiple PDFs - process each
          await logProcessingEvent(
            emailId,
            EventTypes.AI_PROCESSING_STARTED,
            `Processing ${pdfAttachments.length} PDFs with Sift AI`,
            { files: pdfAttachments.map(p => p.filename) }
          );
          
          const allInvoices = [];
          
          for (const pdf of pdfAttachments) {
            const ocrResult = await processWithMistralOCR(
              pdf.buffer,
              pdf.filename,
              {
                customFields: enhancedAiConfig.custom_fields
              }
            );
            
            if (ocrResult.success && ocrResult.invoices) {
              // Use unified processing for consistency
              const processedFromPdf = processMultipleInvoices(
                ocrResult.invoices,
                pdf.filename
              );
              allInvoices.push(...processedFromPdf);
            }
              
            // Accumulate usage stats
            if (ocrResult.usage) {
              totalUsage.ocrPages += ocrResult.usage.ocrPages || 0;
              totalUsage.ocrCost += ocrResult.usage.ocrCost || 0;
              totalUsage.extractionTokens += ocrResult.usage.extractionTokens || 0;
              totalUsage.extractionCost += ocrResult.usage.extractionCost || 0;
              totalUsage.totalCost += ocrResult.usage.totalCost || 0;
            }
          }
          
          if (allInvoices.length > 0) {
            extractedData = {
              multiple_invoices: true,
              invoice_count: allInvoices.length,
              invoices: allInvoices
            };
          } else {
            // No invoices found in any PDFs
            console.log('⚠️ No invoices detected in any of the PDFs');
            extractedData = {
              data: {
                message: 'No invoices found in documents',
                document_type: 'Non-invoice documents'
              },
              confidence: 0,
              confidence_explanation: 'Documents do not appear to contain invoice data',
              no_invoices_found: true
            };
          }
          
          // Log total cost for all PDFs
          if (totalUsage.totalCost > 0) {
            console.log('💰 Total Processing Cost:');
            console.log(`   OCR: $${totalUsage.ocrCost.toFixed(4)} (${totalUsage.ocrPages} pages)`);
            console.log(`   Extraction: $${totalUsage.extractionCost.toFixed(4)} (~${totalUsage.extractionTokens} tokens)`);
            console.log(`   Total: $${totalUsage.totalCost.toFixed(4)}`);
          }
        }
        
        console.log('✅ AI processing successful');
        
        // Log AI completion
        await logProcessingEvent(
          emailId,
          EventTypes.AI_PROCESSING_COMPLETED,
          'AI extraction completed',
          {
            method: 'ocr',
            pages: totalUsage.ocrPages,
            cost: totalUsage.totalCost
          }
        );
        
        // Log total cost for all processing
        if (totalUsage.totalCost > 0) {
          console.log('💰 Processing Cost:');
          console.log(`   OCR: $${totalUsage.ocrCost.toFixed(4)} (${totalUsage.ocrPages} pages)`);
          console.log(`   Extraction: $${totalUsage.extractionCost.toFixed(4)} (~${totalUsage.extractionTokens} tokens)`);
          console.log(`   Total: $${totalUsage.totalCost.toFixed(4)}`);
        }
      } catch (mistralError) {
        console.error('❌ Mistral AI processing failed');
        console.error('   Error:', mistralError.message);
        throw new Error(`AI processing failed: ${mistralError.message}`);
      }
      
      // Check if we got multiple invoices
      if (extractedData && extractedData.multiple_invoices) {
          console.log(`📄 Processing ${extractedData.invoice_count} invoices from the same email`);
          await logProcessingEvent(
            emailId,
            EventTypes.MULTIPLE_INVOICES_DETECTED,
            `Detected ${extractedData.invoice_count} invoices`,
            { 
              invoices: extractedData.invoices.map(i => ({ 
                filename: i.filename, 
                vendor: i.data.vendor || i.data.vendor_name,
                invoice_number: i.data.invoice_number 
              }))
            }
          );
          
          // Process each invoice separately
          for (let invoiceIndex = 0; invoiceIndex < extractedData.invoices.length; invoiceIndex++) {
            const invoice = extractedData.invoices[invoiceIndex];
            console.log(`   Processing invoice: ${invoice.filename}`);
            
            // Create a separate record for each invoice
            // Wrap the data in the expected structure
            // Extract the base thread subject (without PDF filenames or invoice numbers)
            let threadSubject = emailData.subject.replace(/^(fwd:\s*)+/gi, '');
            threadSubject = threadSubject.replace(/ - (Invoice_|invoice_|INV-|Invoice |invoice ).*$/i, '');
            threadSubject = threadSubject.replace(/ - [^-]*\.(pdf|xlsx|xls|doc|docx).*$/i, '');
            threadSubject = threadSubject.trim();
            const subjectWithFile = `${emailData.subject} - ${invoice.filename}`;
            
            // Check if this exact email+PDF combination already exists to prevent duplicates
            const { data: existingEmail } = await supabase
              .from('processed_emails')
              .select('id')
              .eq('client_id', client.id)
              .eq('email_subject', subjectWithFile)
              .single();
            
            if (existingEmail) {
              console.log(`⚠️ Skipping duplicate: ${subjectWithFile}`);
              continue; // Skip this invoice, it's already processed
            }
            
            const { data: newEmail } = await supabase
              .from('processed_emails')
              .insert({
                client_id: client.id,
                email_subject: subjectWithFile,
                thread_subject: threadSubject,
                email_from: emailData.from,
                email_message_id: `${emailData.messageId || emailData.message_id || ''}_${invoiceIndex}`,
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
                // Extract top-level fields from invoice data
                vendor: invoice.data?.vendor || invoice.data?.vendor_name,
                total: invoice.data?.total || invoice.data?.total_amount,
                currency: invoice.data?.currency,
                invoice_number: invoice.data?.invoice_number,
                invoice_date: invoice.data?.invoice_date,
                account_number: (invoice.data?.bank_account_number !== 'NOTFOUND' ? invoice.data?.bank_account_number : (invoice.data?.account_number !== 'NOTFOUND' ? invoice.data?.account_number : null)) || invoice.data?.custom_fields?.account_number || null,
                bank: (invoice.data?.bank_name !== 'NOTFOUND' ? invoice.data?.bank_name : (invoice.data?.bank !== 'NOTFOUND' ? invoice.data?.bank : null)) || invoice.data?.custom_fields?.bank || null,
                sort_code: invoice.data?.sort_code || invoice.data?.custom_fields?.sort_code || null,
                swift_code: invoice.data?.swift_code || invoice.data?.custom_fields?.swift_code || null,
                country: invoice.data?.country || invoice.data?.custom_fields?.country || null,
                description: invoice.data?.description || invoice.data?.custom_fields?.description || null,
                customer_name: invoice.data?.customer_name || invoice.data?.custom_fields?.customer_name || null,
                customer_address: invoice.data?.customer_address || invoice.data?.custom_fields?.customer_address || null
              })
              .select()
              .single();
              
            if (newEmail && client.google_sheet_id && invoice.confidence >= (aiConfig?.confidence_threshold || 85)) {
              await addToGoogleSheet(
                client.google_sheet_id,
                invoice.data,
                client.sheet_settings
              );
            }
          }
          
          // Update the original email record to show it had multiple invoices
          await supabase
            .from('processed_emails')
            .update({
              processing_status: 'completed',
              extracted_data: { 
                multiple_invoices: true, 
                invoice_count: extractedData.invoice_count,
                invoices_processed: extractedData.invoices.map(i => i.filename)
              }
            })
            .eq('id', emailId);
            
          // Log completion for multi-invoice processing
          await logProcessingEvent(
            emailId,
            EventTypes.PROCESSING_COMPLETED,
            `Successfully processed ${extractedData.invoice_count} invoices`,
            {
              invoice_count: extractedData.invoice_count,
              invoices: extractedData.invoices.map(i => ({
                filename: i.filename,
                vendor: i.data.vendor || i.data.vendor_name,
                total: i.data.total || i.data.total_amount,
                confidence: i.confidence
              }))
            }
          );
            
          return; // Exit early since we've handled all invoices
        }
    } else {
      // No PDFs to process - likely just text or images
      console.log('⚠️ No PDFs found to process');
      // Return a no-invoice result
      extractedData = {
        data: {
          message: 'No PDF attachments found',
          document_type: 'Non-PDF document'
        },
        confidence: 0,
        confidence_explanation: 'No PDF documents to process',
        no_invoices_found: true
      };
    }

    // Check if we found no invoices (which is OK, not an error)
    if (extractedData.no_invoices_found) {
      console.log('📄 Document processed: No invoices found');
      await supabase
        .from('processed_emails')
        .update({
          extracted_data: extractedData.data,
          processing_status: 'completed',
          confidence_score: 0,
          confidence_explanation: extractedData.confidence_explanation || 'No invoices found in document'
        })
        .eq('id', emailId);
      
      // Log as completed (not failed)
      await logProcessingEvent(
        emailId,
        EventTypes.PROCESSING_COMPLETED,
        'Document processed - no invoices found',
        {
          document_type: extractedData.data?.document_type || 'Non-invoice document'
        }
      );
      
      return; // Exit early
    }
    
    // CRITICAL: Only mark as completed if we have valid invoice data
    const hasValidInvoiceData = isValidInvoice(extractedData);
    
    if (!hasValidInvoiceData) {
      console.error('❌ Invalid invoice data extracted:', {
        vendor: extractedData.data?.vendor || extractedData.data?.vendor_name,
        total: extractedData.data?.total || extractedData.data?.total_amount,
        confidence: extractedData.confidence,
        raw_data: extractedData.data
      });
      
      await supabase
        .from('processed_emails')
        .update({
          extracted_data: extractedData.data,
          processing_status: 'failed',
          confidence_score: extractedData.confidence,
          error_message: `Failed to extract valid invoice data. Confidence: ${extractedData.confidence}%. ${extractedData.confidence_explanation || ''}`
        })
        .eq('id', emailId);
      
      // Log the failure
      await logProcessingEvent(
        emailId,
        EventTypes.PROCESSING_FAILED,
        'Failed to extract valid invoice data',
        {
          vendor: extractedData.data?.vendor || extractedData.data?.vendor_name,
          total: extractedData.data?.total || extractedData.data?.total_amount,
          confidence: extractedData.confidence,
          reason: 'Missing required fields'
        }
      );
      
      throw new Error(`Invoice extraction failed with ${extractedData.confidence}% confidence`);
    }
    
    await supabase
      .from('processed_emails')
      .update({
        extracted_data: extractedData, // Save the full structure including data, confidence, etc.
        processing_status: 'completed',
        confidence_score: extractedData.confidence,
        confidence_explanation: extractedData.confidence < 100 ? extractedData.confidence_explanation : null,
        // Extract top-level fields from the normalized data
        vendor: extractedData.data?.vendor,
        total: extractedData.data?.total,
        currency: extractedData.data?.currency,
        invoice_number: extractedData.data?.invoice_number,
        invoice_date: extractedData.data?.invoice_date,
        account_number: extractedData.data?.account_number,
        bank: extractedData.data?.bank,
        sort_code: extractedData.data?.sort_code,
        swift_code: extractedData.data?.swift_code,
        country: extractedData.data?.country,
        description: extractedData.data?.description,
        customer_name: extractedData.data?.customer_name,
        customer_address: extractedData.data?.customer_address
      })
      .eq('id', emailId);

    // Log successful completion
    await logProcessingEvent(
      emailId,
      EventTypes.PROCESSING_COMPLETED,
      'Invoice processing completed successfully',
      {
        vendor: extractedData.data?.vendor || extractedData.data?.vendor_name,
        total: extractedData.data?.total || extractedData.data?.total_amount,
        confidence: extractedData.confidence,
        invoice_number: extractedData.data?.invoice_number
      }
    );

    if (client.google_sheet_id && extractedData.confidence >= (aiConfig?.confidence_threshold || 85)) {
      await addToGoogleSheet(
        client.google_sheet_id,
        extractedData.data,
        client.sheet_settings
      );
    }

  } catch (error) {
    console.error('Error in async email processing:', error);
    
    // Create detailed error report
    const errorDetails = {
      error: error.message,
      timestamp: new Date().toISOString(),
      stack: error.stack,
      attachmentCount: emailData?.attachments?.length || 0,
      useSecondaryAI: process.env.USE_ANTHROPIC_FOR_PDFS === 'true',
      fallbackUsed: error.message?.includes('Fallback') || false
    };
    
    await supabase
      .from('processed_emails')
      .update({
        processing_status: 'failed',
        extracted_data: errorDetails,
        error_message: error.message
      })
      .eq('id', emailId);
      
    // Log the error
    await logProcessingEvent(
      emailId,
      EventTypes.PROCESSING_FAILED,
      'Processing failed with error',
      errorDetails
    );
      
    // Log to help with debugging
    console.error('📧 Failed email details:', {
      emailId,
      subject: emailData?.subject || 'Unknown',
      from: emailData?.from || 'Unknown',
      error: error.message
    });
  }
};

export const reprocessEmail = async (emailId, clientId) => {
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

    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .eq('id', clientId)
      .single();

    return { success: true, message: 'Reprocessing initiated' };
  } catch (error) {
    console.error('Error reprocessing email:', error);
    throw error;
  }
};