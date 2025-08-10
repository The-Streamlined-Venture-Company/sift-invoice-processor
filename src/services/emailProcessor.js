import { supabase } from '../utils/supabaseServer.js';
import { extractInvoiceData } from './openaiService.js';
import { extractInvoiceFromPDF, extractInvoiceFromMultiplePDFs } from './anthropicService.js';
import { addToGoogleSheet } from './googleSheetsService.js';
import { convertPDFToImages } from './pdfConverter.js';
import { logProcessingEvent, EventTypes } from './loggingService.js';
import { extractInvoiceFiles, isZipFile, getZipInfo } from '../utils/zipHandler.js';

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
      const { data: newRecord, error: emailError } = await supabase
        .from('processed_emails')
        .insert({
          client_id: client.id,
          email_subject: emailData.subject,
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

    // Check if we should use Anthropic for PDFs
    const useAnthropicForPDFs = process.env.USE_ANTHROPIC_FOR_PDFS === 'true';
    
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
        throw new Error(`Expected invoice attachments but none were provided. Subject: ${emailData.subject}`);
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
        if (useAnthropicForPDFs) {
          // Store PDF for direct Anthropic processing
          pdfAttachments.push(attachment);
          const fromZipNote = attachment.fromZip ? ` (from ${attachment.fromZip})` : '';
          console.log(`📄 PDF queued for Anthropic: ${attachment.filename}${fromZipNote}`);
          await logProcessingEvent(
            emailId,
            EventTypes.PDF_DETECTED,
            `PDF detected: ${attachment.filename}${fromZipNote}`,
            { 
              filename: attachment.filename, 
              size: attachment.buffer?.length,
              fromZip: attachment.fromZip 
            }
          );
        } else {
          // Convert PDF to images for GPT-4o processing
          console.log(`Converting PDF to images: ${attachment.filename}`);
          try {
            const pdfImages = await convertPDFToImages(attachment.buffer);
            documentImages.push(...pdfImages);
            console.log(`✅ Converted ${attachment.filename} to ${pdfImages.length} image(s)`);
          } catch (error) {
            console.error(`Failed to convert PDF ${attachment.filename}:`, error);
            // Fallback to text extraction
            documentText += `[PDF: ${attachment.filename} - conversion failed]\n`;
          }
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
    if (pdfAttachments.length > 0 && useAnthropicForPDFs) {
      console.log(`🎯 Primary: Anthropic for direct PDF processing (${pdfAttachments.length} PDFs)`);
      
      try {
        if (pdfAttachments.length === 1) {
          // Single PDF - process it directly
          await logProcessingEvent(
            emailId,
            EventTypes.AI_PROCESSING_STARTED,
            'Processing single PDF with Anthropic',
            { filename: pdfAttachments[0].filename }
          );
          extractedData = await extractInvoiceFromPDF(
            pdfAttachments[0].buffer,
            enhancedAiConfig
          );
        } else {
          // Multiple PDFs - let Anthropic process ALL invoices
          await logProcessingEvent(
            emailId,
            EventTypes.AI_PROCESSING_STARTED,
            `Processing ${pdfAttachments.length} PDFs with Anthropic`,
            { files: pdfAttachments.map(p => p.filename) }
          );
          extractedData = await extractInvoiceFromMultiplePDFs(
            pdfAttachments,
            enhancedAiConfig
          );
        }
        console.log('✅ Anthropic processing successful');
        
        // Check if we got multiple invoices
        if (extractedData.multiple_invoices) {
          console.log(`📄 Processing ${extractedData.invoice_count} invoices from the same email`);
          await logProcessingEvent(
            emailId,
            EventTypes.MULTIPLE_INVOICES_DETECTED,
            `Detected ${extractedData.invoice_count} invoices`,
            { 
              invoices: extractedData.invoices.map(i => ({ 
                filename: i.filename, 
                vendor: i.data.vendor,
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
            const { data: newEmail } = await supabase
              .from('processed_emails')
              .insert({
                client_id: client.id,
                email_subject: `${emailData.subject} - ${invoice.filename}`,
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
                processed_at: new Date().toISOString()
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
            
          return; // Exit early since we've handled all invoices
        }
      } catch (anthropicError) {
        console.log('⚠️ Anthropic failed, falling back to OpenAI Vision...');
        console.log('   Error:', anthropicError.message);
        
        // Fallback: Convert PDFs to images and use OpenAI Vision
        try {
          const fallbackImages = [];
          for (const pdf of pdfAttachments) {
            console.log(`   Converting ${pdf.filename} to images...`);
            const pdfImages = await convertPDFToImages(pdf.buffer);
            fallbackImages.push(...pdfImages);
          }
          
          console.log(`   🖼️ Converted ${pdfAttachments.length} PDFs to ${fallbackImages.length} images`);
          extractedData = await extractInvoiceData(
            documentText,
            fallbackImages,
            { 
              ...aiConfig, 
              model: 'gpt-4o',
              fallbackUsed: true,
              fallbackReason: `Anthropic failed: ${anthropicError.message}`
            }
          );
          console.log('✅ OpenAI Vision fallback successful');
        } catch (openaiError) {
          console.error('❌ Both Anthropic and OpenAI failed');
          throw new Error(`All AI providers failed. Anthropic: ${anthropicError.message}. OpenAI: ${openaiError.message}`);
        }
      }
    } else {
      // Use OpenAI with converted images or text (original path)
      console.log('🎯 Using OpenAI Vision (Anthropic disabled or no PDFs)');
      extractedData = await extractInvoiceData(
        documentText,
        documentImages,
        aiConfig
      );
    }

    // CRITICAL: Only mark as completed if we have valid invoice data
    const hasValidInvoiceData = extractedData.data && 
                                extractedData.data.vendor && 
                                extractedData.data.total &&
                                extractedData.confidence >= 50; // Minimum 50% confidence
    
    if (!hasValidInvoiceData) {
      console.error('❌ Invalid invoice data extracted:', {
        vendor: extractedData.data?.vendor,
        total: extractedData.data?.total,
        confidence: extractedData.confidence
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
      
      throw new Error(`Invoice extraction failed with ${extractedData.confidence}% confidence`);
    }
    
    await supabase
      .from('processed_emails')
      .update({
        extracted_data: extractedData, // Save the full structure including data, confidence, etc.
        processing_status: 'completed',
        confidence_score: extractedData.confidence,
        error_message: extractedData.confidence < 100 ? extractedData.confidence_explanation : null
      })
      .eq('id', emailId);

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
      useAnthropicForPDFs: process.env.USE_ANTHROPIC_FOR_PDFS === 'true',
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