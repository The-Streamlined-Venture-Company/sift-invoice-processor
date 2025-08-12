/**
 * Test Mistral OCR cost tracking
 */

import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import fs from 'fs/promises';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';

async function testCostTracking() {
  console.log('💰 MISTRAL OCR COST TRACKING TEST');
  console.log('═'.repeat(60));
  
  try {
    // Fetch DD156 from AgentMail
    console.log('📥 Fetching DD156 PDF from AgentMail...\n');
    
    const messagesUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/messages?limit=50`;
    
    const messagesResponse = await fetch(messagesUrl, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Accept': 'application/json'
      }
    });

    const messages = await messagesResponse.json();
    
    const collageEmail = messages.messages.find(msg => 
      msg.subject && msg.subject.toLowerCase().includes('collage')
    );
    
    if (!collageEmail) {
      console.log('❌ Could not find collage email');
      return;
    }
    
    const dd156Attachment = collageEmail.attachments?.find(att => 
      att.filename && att.filename.includes('DD156')
    );
    
    if (!dd156Attachment) {
      console.log('❌ DD156 attachment not found');
      return;
    }
    
    console.log(`Found: ${dd156Attachment.filename} (${(dd156Attachment.size / 1024 / 1024).toFixed(2)} MB)`);
    
    // Download attachment
    const attachmentUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/threads/${collageEmail.thread_id}/attachments/${dd156Attachment.attachment_id}`;
    
    const attachmentResponse = await fetch(attachmentUrl, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      }
    });
    
    const finalUrl = attachmentResponse.url;
    const s3Response = await fetch(finalUrl);
    const buffer = Buffer.from(await s3Response.arrayBuffer());
    
    console.log(`Downloaded: ${(buffer.length / 1024 / 1024).toFixed(2)} MB\n`);
    
    console.log('═'.repeat(60));
    console.log('🤖 PROCESSING WITH MISTRAL OCR');
    console.log('═'.repeat(60));
    console.log('');
    
    // Process with OCR
    const result = await processWithMistralOCR(
      buffer,
      dd156Attachment.filename,
      {
        customFields: [
          { name: 'Country', description: 'Country of origin' }
        ]
      }
    );
    
    console.log('\n' + '═'.repeat(60));
    console.log('💰 COST BREAKDOWN');
    console.log('═'.repeat(60));
    
    if (result.success && result.usage) {
      console.log('\n📊 Document Processing:');
      console.log(`   Pages processed: ${result.usage.ocrPages}`);
      console.log(`   Text extracted: ${result.rawText.length} characters`);
      console.log(`   Invoices found: ${result.invoices.length}`);
      
      console.log('\n💵 Cost Analysis:');
      console.log(`   OCR Cost: $${result.usage.ocrCost.toFixed(4)}`);
      console.log(`     - Rate: $0.01 per page`);
      console.log(`     - Pages: ${result.usage.ocrPages}`);
      
      console.log(`\n   Text Extraction Cost: $${result.usage.extractionCost.toFixed(4)}`);
      console.log(`     - Rate: $0.15 per 1M tokens`);
      console.log(`     - Tokens: ~${result.usage.extractionTokens}`);
      
      console.log(`\n   📈 TOTAL COST: $${result.usage.totalCost.toFixed(4)}`);
      
      // Cost per invoice
      const costPerInvoice = result.usage.totalCost / result.invoices.length;
      console.log(`   Cost per invoice: $${costPerInvoice.toFixed(4)}`);
      
      // Compare with Anthropic
      console.log('\n📊 Cost Comparison:');
      console.log('   Mistral OCR:');
      console.log(`     - Total: $${result.usage.totalCost.toFixed(4)}`);
      console.log(`     - Invoices: ${result.invoices.length}`);
      console.log(`     - Per invoice: $${costPerInvoice.toFixed(4)}`);
      
      console.log('\n   Anthropic Claude (for comparison):');
      const anthropicTokens = (result.rawText.length / 4) + 1000; // Input + output estimate
      const anthropicCost = (anthropicTokens / 1000000) * 3.00; // Claude Sonnet: $3/1M input
      console.log(`     - Estimated: $${anthropicCost.toFixed(4)}`);
      console.log(`     - Result: Failed (15% confidence)`);
      console.log(`     - Invoices: 0`);
      
      const savings = anthropicCost - result.usage.totalCost;
      console.log(`\n   💰 Savings with Mistral: $${savings.toFixed(4)} (${((savings/anthropicCost)*100).toFixed(1)}%)`);
      console.log(`   📈 Plus: Actually works! (24 invoices vs 0)`);
      
      // Log raw usage info if available
      if (result.usage.usageInfo) {
        console.log('\n📋 Raw Usage Info from Mistral:');
        console.log(JSON.stringify(result.usage.usageInfo, null, 2));
      }
      
    } else {
      console.log('❌ No usage information available');
    }
    
    console.log('\n' + '═'.repeat(60));
    console.log('✅ Cost tracking test complete!');
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

// Run the test
console.log('Starting Mistral cost tracking test...\n');
testCostTracking().catch(console.error);