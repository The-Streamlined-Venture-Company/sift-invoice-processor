import { supabase } from '../utils/supabaseServer.js';
import { extractInvoiceData } from './openaiService.js';
import { addToGoogleSheet } from './googleSheetsService.js';
import { convertPDFToImages } from './pdfConverter.js';

export const processIncomingEmail = async (emailData, agentmailInbox) => {
  try {
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('*')
      .eq('agentmail_inbox', agentmailInbox)
      .single();

    if (clientError || !client) {
      throw new Error('Client not found for inbox: ' + agentmailInbox);
    }

    const { data: emailRecord, error: emailError } = await supabase
      .from('processed_emails')
      .insert({
        client_id: client.id,
        email_subject: emailData.subject,
        email_from: emailData.from,
        processing_status: 'processing'
      })
      .select()
      .single();

    if (emailError) throw emailError;

    processEmailAsync(emailRecord.id, emailData, client);

    return emailRecord;
  } catch (error) {
    console.error('Error processing incoming email:', error);
    throw error;
  }
};

const processEmailAsync = async (emailId, emailData, client) => {
  try {
    let documentText = '';
    let documentImages = [];

    for (const attachment of emailData.attachments) {
      if (attachment.mimetype === 'application/pdf') {
        // Convert PDF to images for GPT-5/GPT-4o processing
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

    const extractedData = await extractInvoiceData(
      documentText,
      documentImages,
      aiConfig
    );

    await supabase
      .from('processed_emails')
      .update({
        extracted_data: extractedData.data,
        processing_status: 'completed',
        confidence_score: extractedData.confidence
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
    
    await supabase
      .from('processed_emails')
      .update({
        processing_status: 'failed',
        extracted_data: { error: error.message }
      })
      .eq('id', emailId);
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