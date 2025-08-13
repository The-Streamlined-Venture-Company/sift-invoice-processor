#!/usr/bin/env node

import { supabase } from '../src/utils/supabaseServer.js';

async function cleanDuplicates() {
  console.log('🧹 Cleaning Duplicate Emails');
  console.log('='.repeat(60));
  
  // Get all processed emails
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .order('created_at', { ascending: true });
  
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  // Group by subject to find duplicates
  const subjectGroups = {};
  emails.forEach(email => {
    const subject = email.email_subject;
    if (!subjectGroups[subject]) {
      subjectGroups[subject] = [];
    }
    subjectGroups[subject].push(email);
  });
  
  // Find subjects with duplicates
  const duplicates = Object.entries(subjectGroups)
    .filter(([subject, emails]) => emails.length > 1);
  
  console.log(`Found ${duplicates.length} subjects with duplicates`);
  
  let totalDeleted = 0;
  
  for (const [subject, duplicateEmails] of duplicates) {
    // Skip the special case of multi-invoice emails (they have different subjects)
    if (subject.includes(' - ') && subject.includes('.pdf')) {
      continue; // These are individual invoice records from multi-invoice PDFs
    }
    
    // Keep the first one (oldest), delete the rest
    const toDelete = duplicateEmails.slice(1);
    
    if (toDelete.length > 0) {
      console.log(`\n📧 ${subject}`);
      console.log(`   Keeping: ${duplicateEmails[0].created_at}`);
      console.log(`   Deleting: ${toDelete.length} duplicate(s)`);
      
      for (const email of toDelete) {
        const { error: deleteError } = await supabase
          .from('processed_emails')
          .delete()
          .eq('id', email.id);
        
        if (deleteError) {
          console.error(`   ❌ Error deleting ${email.id}:`, deleteError.message);
        } else {
          console.log(`   ✅ Deleted duplicate: ${email.id} (${email.created_at})`);
          totalDeleted++;
        }
      }
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log(`✨ Cleanup complete: Deleted ${totalDeleted} duplicate emails`);
  
  process.exit(0);
}

// Ask for confirmation
console.log('⚠️  WARNING: This will delete duplicate emails from the database');
console.log('   (Keeping the oldest/first occurrence of each)');
console.log('');
console.log('Type "yes" to continue, or Ctrl+C to cancel:');

process.stdin.once('data', (data) => {
  if (data.toString().trim().toLowerCase() === 'yes') {
    cleanDuplicates().catch(console.error);
  } else {
    console.log('Cancelled');
    process.exit(0);
  }
});