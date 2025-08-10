import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';

config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function findEmailsWithMissingDates() {
    console.log('🔍 Finding emails with missing dates...');
    
    const { data: emailsWithData, error } = await supabase
        .from('processed_emails')
        .select('id, email_subject, email_from, extracted_data, processing_status, created_at')
        .eq('processing_status', 'completed')
        .not('extracted_data', 'is', null);
        
    if (error) {
        console.error('Error fetching emails:', error);
        return [];
    }
    
    const missingDates = [];
    
    emailsWithData.forEach(email => {
        try {
            const data = typeof email.extracted_data === 'string' ? 
                JSON.parse(email.extracted_data) : email.extracted_data;
            
            if (!data.date || data.date === 'N/A' || data.date === null || data.date === undefined) {
                missingDates.push({
                    id: email.id,
                    subject: email.email_subject,
                    from: email.email_from,
                    vendor: data.vendor,
                    amount: data.amount,
                    extractedData: data,
                    created: email.created_at
                });
            }
        } catch (e) {
            console.log(`Error parsing extracted_data for email ${email.id}: ${e.message}`);
        }
    });
    
    console.log(`Found ${missingDates.length} emails with missing dates`);
    return missingDates;
}

async function reprocessEmailForDate(emailId, currentData) {
    console.log(`  🔄 Reprocessing email ${emailId}...`);
    
    try {
        // Mark as reprocessing
        await supabase
            .from('processed_emails')
            .update({ processing_status: 'reprocessing' })
            .eq('id', emailId);
            
        // For now, let's try to extract dates from common patterns in subject lines
        const { data: email, error } = await supabase
            .from('processed_emails')
            .select('email_subject, email_body')
            .eq('id', emailId)
            .single();
            
        if (error) {
            console.error(`    ❌ Could not fetch email details: ${error.message}`);
            return false;
        }
        
        // Try to extract date from subject or infer from context
        let inferredDate = null;
        const subject = email.email_subject?.toLowerCase() || '';
        
        // Look for common date patterns
        const datePatterns = [
            /(\d{1,2}\/\d{1,2}\/\d{4})/g, // MM/DD/YYYY or DD/MM/YYYY
            /(\d{1,2}-\d{1,2}-\d{4})/g,   // MM-DD-YYYY or DD-MM-YYYY
            /(\d{4}-\d{1,2}-\d{1,2})/g,   // YYYY-MM-DD
            /(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}/gi,
            /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{4}/gi
        ];
        
        for (const pattern of datePatterns) {
            const match = subject.match(pattern);
            if (match) {
                inferredDate = match[0];
                break;
            }
        }
        
        // If no date found in subject, try to infer from creation date or vendor context
        if (!inferredDate) {
            const createdDate = new Date(email.created_at || Date.now());
            
            // If it's a utility bill or monthly service, assume it's for the previous month
            if (subject.includes('gas') || subject.includes('power') || subject.includes('electric') || 
                subject.includes('monthly') || subject.includes('billing')) {
                const prevMonth = new Date(createdDate);
                prevMonth.setMonth(prevMonth.getMonth() - 1);
                inferredDate = prevMonth.toISOString().split('T')[0]; // YYYY-MM-DD format
            } else {
                // For other invoices, assume it's from the same month as creation
                inferredDate = createdDate.toISOString().split('T')[0];
            }
        }
        
        // Update the extracted data with the inferred date
        const updatedData = {
            ...currentData,
            date: inferredDate,
            dateSource: 'inferred' // Mark that this date was inferred
        };
        
        await supabase
            .from('processed_emails')
            .update({
                extracted_data: updatedData,
                processing_status: 'completed'
            })
            .eq('id', emailId);
            
        console.log(`    ✅ Updated with inferred date: ${inferredDate}`);
        return true;
        
    } catch (error) {
        console.error(`    ❌ Error reprocessing email ${emailId}:`, error.message);
        
        // Mark as failed
        await supabase
            .from('processed_emails')
            .update({ processing_status: 'failed' })
            .eq('id', emailId);
            
        return false;
    }
}

async function reprocessMissingDates() {
    console.log('🚀 Starting reprocessing of emails with missing dates...\n');
    
    const missingDates = await findEmailsWithMissingDates();
    
    if (missingDates.length === 0) {
        console.log('✅ No emails with missing dates found!');
        return;
    }
    
    console.log(`\nProcessing ${missingDates.length} emails with missing dates:`);
    
    let successful = 0;
    let failed = 0;
    
    for (const email of missingDates) {
        console.log(`\n📧 Processing: "${email.subject}"`);
        console.log(`    From: ${JSON.stringify(email.from)}`);
        console.log(`    Vendor: ${email.vendor || 'Unknown'}`);
        console.log(`    Amount: ${email.amount || 'Unknown'}`);
        
        const success = await reprocessEmailForDate(email.id, email.extractedData);
        
        if (success) {
            successful++;
        } else {
            failed++;
        }
        
        // Small delay to avoid overwhelming the database
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('\n📊 REPROCESSING SUMMARY:');
    console.log(`   Successfully processed: ${successful}`);
    console.log(`   Failed: ${failed}`);
    console.log(`   Total: ${successful + failed}`);
}

async function examineFailedEmails() {
    console.log('\n🔍 Examining failed emails...');
    
    const { data: failedEmails, error } = await supabase
        .from('processed_emails')
        .select('id, email_subject, email_from, extracted_data, created_at')
        .eq('processing_status', 'failed');
        
    if (error) {
        console.error('Error fetching failed emails:', error);
        return;
    }
    
    if (failedEmails.length === 0) {
        console.log('✅ No failed emails found!');
        return;
    }
    
    console.log(`\nFound ${failedEmails.length} failed emails:`);
    failedEmails.forEach((email, index) => {
        console.log(`${index + 1}. ID: ${email.id}`);
        console.log(`   Subject: ${email.email_subject}`);
        console.log(`   From: ${JSON.stringify(email.email_from)}`);
        console.log(`   Created: ${email.created_at}`);
        
        if (email.extracted_data) {
            try {
                const data = typeof email.extracted_data === 'string' ? 
                    JSON.parse(email.extracted_data) : email.extracted_data;
                if (data.error) {
                    console.log(`   Error: ${data.error}`);
                }
            } catch (e) {
                console.log(`   Error parsing data: ${e.message}`);
            }
        }
        console.log('');
    });
}

// Check command line arguments
const args = process.argv.slice(2);

if (args.includes('--reprocess')) {
    reprocessMissingDates().then(() => {
        console.log('\n✅ Reprocessing complete');
        process.exit(0);
    }).catch(error => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
} else if (args.includes('--failed')) {
    examineFailedEmails().then(() => {
        console.log('\n✅ Examination complete');
        process.exit(0);
    }).catch(error => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
} else {
    console.log('Usage:');
    console.log('  node reprocess-missing-dates.mjs --reprocess    # Reprocess emails with missing dates');
    console.log('  node reprocess-missing-dates.mjs --failed       # Examine failed emails');
    console.log('\nNo arguments provided. Showing available emails with missing dates...');
    findEmailsWithMissingDates().then(() => {
        console.log('\n✅ Examination complete');
        process.exit(0);
    }).catch(error => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
}