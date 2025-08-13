import { supabase } from '../src/utils/supabaseServer.js';

async function countOCRCalls() {
  console.log('📊 Counting Mistral OCR Processing Calls\n');
  console.log('=' .repeat(60));
  
  // Get all emails that were processed
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  // Count Mistral OCR processed emails
  let mistralCount = 0;
  let totalPages = 0;
  const mistralEmails = [];
  
  emails.forEach(email => {
    const model = email.extracted_data?.model;
    const method = email.extracted_data?.method;
    
    if (model === 'mistral-ocr-latest' || method === 'ocr') {
      mistralCount++;
      
      // Track details
      mistralEmails.push({
        subject: email.email_subject,
        created: email.created_at,
        confidence: email.confidence_score,
        model: model
      });
      
      // Estimate pages (DD156 has 84 pages)
      if (email.email_subject?.includes('DD156') || email.email_subject?.includes('collage')) {
        totalPages += 84;
      }
    }
  });
  
  console.log(`Total emails processed: ${emails.length}`);
  console.log(`Mistral OCR processed: ${mistralCount}`);
  console.log(`\nEstimated pages processed: ${totalPages}`);
  
  // Calculate actual cost
  const actualCostPerPage = 0.001; // $1 per 1000 pages
  const actualOCRCost = totalPages * actualCostPerPage;
  
  console.log('\n💰 Cost Analysis:');
  console.log(`   Correct pricing: $0.001 per page ($1 per 1000 pages)`);
  console.log(`   Pages processed: ${totalPages}`);
  console.log(`   Expected OCR cost: $${actualOCRCost.toFixed(4)}`);
  console.log(`   Your actual bill: $0.17`);
  
  // Count unique DD156 processing sessions
  const dd156Sessions = mistralEmails.filter(e => 
    e.subject?.includes('DD156') || e.subject?.includes('collage')
  );
  
  const uniqueSessions = new Set(
    dd156Sessions.map(e => e.created.slice(0, 16)) // Group by minute
  ).size;
  
  console.log(`\n📋 DD156 Processing Sessions: ${uniqueSessions}`);
  
  // Based on actual billing
  const billPages = 0.17 / 0.001; // $0.17 OCR cost / $0.001 per page
  console.log(`\n✅ Based on your bill ($0.17 OCR):`)
  console.log(`   You processed: ${billPages} pages total`);
  console.log(`   DD156 PDFs processed: ${Math.round(billPages / 84)} times`);
  
  if (mistralEmails.length > 0) {
    console.log('\n📝 Mistral OCR Processing History:');
    mistralEmails.slice(0, 5).forEach((email, i) => {
      console.log(`   ${i + 1}. ${email.subject}`);
      console.log(`      Created: ${email.created}`);
      console.log(`      Confidence: ${email.confidence}%`);
    });
    
    if (mistralEmails.length > 5) {
      console.log(`   ... and ${mistralEmails.length - 5} more`);
    }
  }
  
  console.log('\n' + '=' .repeat(60));
  console.log('Summary: You\'ve processed the DD156 PDF approximately 2 times');
  console.log('Cost: $0.084 per processing (84 pages × $0.001)');
  
  process.exit(0);
}

countOCRCalls().catch(console.error);