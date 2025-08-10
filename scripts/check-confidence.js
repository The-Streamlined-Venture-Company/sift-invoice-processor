#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkExtractedFields() {
  const { data: invoice } = await supabase
    .from('processed_emails')
    .select('email_subject, extracted_data, confidence_score')
    .ilike('email_subject', '%Invoice3607907%')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (invoice) {
    const data = invoice.extracted_data;
    console.log('Checking confidence for:', invoice.email_subject);
    console.log('Confidence Score:', invoice.confidence_score + '%');
    console.log('');
    console.log('Required Fields (each -15% if missing):');
    console.log('  vendor:', data.vendor ? '✅' : '❌');
    console.log('  invoice_number:', data.invoice_number ? '✅' : '❌');
    console.log('  date:', data.date ? '✅' : '❌');
    console.log('  total:', data.total ? '✅' : '❌');
    
    console.log('');
    console.log('Important Fields (each -5% if missing):');
    const hasTax = data.tax !== undefined && data.tax !== null;
    console.log('  line_items:', data.line_items ? '✅' : '❌');
    console.log('  tax:', hasTax ? '✅' : '❌');
    console.log('  due_date:', data.due_date ? '✅' : '❌');
    
    console.log('');
    console.log('Line Items Check:');
    console.log('  Has line_items array:', Array.isArray(data.line_items) ? 'Yes' : 'No');
    console.log('  Line items count:', data.line_items?.length || 0);
    
    // Calculate what the score should be
    let calculatedScore = 100;
    let deductions = [];
    if (!data.vendor) { calculatedScore -= 15; deductions.push('vendor -15'); }
    if (!data.invoice_number) { calculatedScore -= 15; deductions.push('invoice_number -15'); }
    if (!data.date) { calculatedScore -= 15; deductions.push('date -15'); }
    if (!data.total) { calculatedScore -= 15; deductions.push('total -15'); }
    if (!data.line_items) { calculatedScore -= 5; deductions.push('line_items field -5'); }
    if (!hasTax) { calculatedScore -= 5; deductions.push('tax field -5'); }
    if (!data.due_date) { calculatedScore -= 5; deductions.push('due_date -5'); }
    if (!Array.isArray(data.line_items) || data.line_items.length === 0) { 
      calculatedScore -= 10; 
      deductions.push('empty line_items -10');
    }
    
    console.log('');
    console.log('Score Calculation:');
    console.log('  Starting: 100%');
    deductions.forEach(d => console.log('  ' + d));
    console.log('  = Final:', calculatedScore + '%');
    
    console.log('');
    console.log('Fields AI extracted:');
    console.log(JSON.stringify(Object.keys(data), null, 2));
  }
}

checkExtractedFields();