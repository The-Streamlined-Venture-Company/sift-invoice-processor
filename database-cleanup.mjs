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

async function examineDatabase() {
    console.log('🔍 Examining database tables...\n');
    
    try {
        // Check clients table
        console.log('=== CLIENTS TABLE ===');
        const { data: clients, error: clientsError } = await supabase
            .from('clients')
            .select('*')
            .order('created_at', { ascending: false });
            
        if (clientsError) {
            console.error('Error fetching clients:', clientsError);
        } else {
            console.log(`Total clients: ${clients.length}`);
            if (clients.length > 0) {
                console.log('\nClients:');
                clients.forEach((client, index) => {
                    console.log(`${index + 1}. ID: ${client.id}`);
                    console.log(`   Email: ${client.email}`);
                    console.log(`   Company: ${client.company_name || client.name || 'No name'}`);
                    console.log(`   AgentMail: ${client.agentmail_inbox || 'No inbox'}`);
                    console.log(`   Created: ${client.created_at}`);
                    console.log('');
                });
            }
        }
        
        // Check processed_emails table
        console.log('\n=== PROCESSED EMAILS TABLE ===');
        const { data: emails, error: emailsError } = await supabase
            .from('processed_emails')
            .select('*')
            .order('created_at', { ascending: false });
            
        if (emailsError) {
            console.error('Error fetching emails:', emailsError);
        } else {
            console.log(`Total emails: ${emails.length}`);
            if (emails.length > 0) {
                console.log('\nFirst 10 emails:');
                emails.slice(0, 10).forEach((email, index) => {
                    console.log(`${index + 1}. ID: ${email.id}`);
                    console.log(`   Subject: ${email.email_subject || 'No subject'}`);
                    console.log(`   From: ${email.email_from || 'No sender'}`);
                    console.log(`   Status: ${email.processing_status}`);
                    console.log(`   Confidence: ${email.confidence_score || 'N/A'}`);
                    console.log(`   Created: ${email.created_at}`);
                    console.log(`   Processed: ${email.processed_at || 'Not processed'}`);
                    if (email.extracted_data) {
                        const data = typeof email.extracted_data === 'string' ? 
                            JSON.parse(email.extracted_data) : email.extracted_data;
                        if (data.vendor) console.log(`   Vendor: ${data.vendor}`);
                        if (data.amount) console.log(`   Amount: ${data.amount}`);
                        if (data.date) console.log(`   Date: ${data.date}`);
                    }
                    console.log('');
                });
            }
        }
        
        // Analyze test emails
        console.log('\n=== TEST EMAIL ANALYSIS ===');
        const testPatterns = ['test', 'testing', 'simple test'];
        for (const pattern of testPatterns) {
            const { data: testEmails, error } = await supabase
                .from('processed_emails')
                .select('id, email_subject, email_from, processing_status')
                .ilike('email_subject', `%${pattern}%`);
                
            if (!error && testEmails.length > 0) {
                console.log(`\nEmails with "${pattern}" in subject (${testEmails.length}):`);
                testEmails.forEach(email => {
                    console.log(`  - ID: ${email.id}, Subject: "${email.email_subject}", From: ${email.email_from}, Status: ${email.processing_status}`);
                });
            }
        }
        
        // Check for duplicate subjects/senders
        console.log('\n=== DUPLICATE ANALYSIS ===');
        console.log('Manual duplicate check...');
        const { data: allEmails } = await supabase
            .from('processed_emails')
            .select('id, email_subject, email_from, processing_status, created_at');
            
        if (allEmails) {
            const seen = new Map();
            const duplicateGroups = new Map();
            
            allEmails.forEach(email => {
                const key = `${email.email_subject?.toLowerCase() || ''}_${email.email_from?.toLowerCase() || ''}`;
                if (seen.has(key)) {
                    if (!duplicateGroups.has(key)) {
                        duplicateGroups.set(key, [seen.get(key)]);
                    }
                    duplicateGroups.get(key).push(email);
                } else {
                    seen.set(key, email);
                }
            });
            
            if (duplicateGroups.size > 0) {
                console.log(`Found ${duplicateGroups.size} duplicate groups:`);
                duplicateGroups.forEach((group, key) => {
                    console.log(`\nDuplicate group for "${key}": ${group.length} emails`);
                    group.forEach(email => {
                        console.log(`  - ID: ${email.id}, Subject: "${email.email_subject}", Created: ${email.created_at}`);
                    });
                });
            } else {
                console.log('No duplicates found');
            }
        }
        
        // Check for date issues in extracted data
        console.log('\n=== DATE ISSUES ANALYSIS ===');
        const { data: emailsWithData, error: dataError } = await supabase
            .from('processed_emails')
            .select('id, email_subject, email_from, extracted_data, processing_status')
            .eq('processing_status', 'completed')
            .not('extracted_data', 'is', null);
            
        if (!dataError && emailsWithData.length > 0) {
            let missingDates = [];
            let invalidDates = [];
            
            emailsWithData.forEach(email => {
                try {
                    const data = typeof email.extracted_data === 'string' ? 
                        JSON.parse(email.extracted_data) : email.extracted_data;
                    
                    if (!data.date) {
                        missingDates.push({ id: email.id, subject: email.email_subject, vendor: data.vendor });
                    } else if (data.date && (data.date.includes('Invalid') || data.date === 'N/A' || data.date === null)) {
                        invalidDates.push({ id: email.id, subject: email.email_subject, date: data.date, vendor: data.vendor });
                    }
                } catch (e) {
                    console.log(`Error parsing extracted_data for email ${email.id}: ${e.message}`);
                }
            });
            
            if (missingDates.length > 0) {
                console.log(`\nEmails with missing dates (${missingDates.length}):`);
                missingDates.forEach(email => {
                    console.log(`  - Email ID: ${email.id}, Subject: "${email.subject}", Vendor: ${email.vendor || 'Unknown'}`);
                });
            }
            
            if (invalidDates.length > 0) {
                console.log(`\nEmails with invalid dates (${invalidDates.length}):`);
                invalidDates.forEach(email => {
                    console.log(`  - Email ID: ${email.id}, Date: ${email.date}, Subject: "${email.subject}"`);
                });
            }
        }
        
        // Check processing status summary
        console.log('\n=== PROCESSING STATUS SUMMARY ===');
        const { data: statusCounts, error: statusError } = await supabase
            .from('processed_emails')
            .select('processing_status')
            .order('processing_status');
            
        if (!statusError) {
            const statusMap = {};
            statusCounts.forEach(email => {
                statusMap[email.processing_status] = (statusMap[email.processing_status] || 0) + 1;
            });
            
            Object.entries(statusMap).forEach(([status, count]) => {
                console.log(`${status}: ${count} emails`);
            });
        }
        
    } catch (error) {
        console.error('Database examination failed:', error);
    }
}

async function removeTestEmails() {
    console.log('\n🧹 Starting test email removal...');
    
    const testPatterns = ['test', 'testing'];
    let totalRemoved = 0;
    
    for (const pattern of testPatterns) {
        const { data: testEmails, error } = await supabase
            .from('processed_emails')
            .select('id, email_subject, email_from')
            .ilike('email_subject', `%${pattern}%`);
            
        if (error) {
            console.error(`Error finding emails with "${pattern}":`, error);
            continue;
        }
        
        if (testEmails.length > 0) {
            console.log(`\nRemoving ${testEmails.length} emails with "${pattern}" in subject...`);
            
            for (const email of testEmails) {
                console.log(`  - Removing: "${email.email_subject}" (ID: ${email.id})`);
                const { error: deleteError } = await supabase
                    .from('processed_emails')
                    .delete()
                    .eq('id', email.id);
                    
                if (deleteError) {
                    console.error(`    ❌ Error removing ${email.id}:`, deleteError);
                } else {
                    console.log(`    ✅ Removed successfully`);
                    totalRemoved++;
                }
            }
        }
    }
    
    console.log(`\n✅ Test email removal complete. Total removed: ${totalRemoved}`);
    return totalRemoved;
}

async function removeDuplicateEmails() {
    console.log('\n🧹 Starting duplicate email removal...');
    
    const { data: allEmails } = await supabase
        .from('processed_emails')
        .select('id, email_subject, email_from, created_at')
        .order('created_at', { ascending: true }); // Oldest first
        
    if (!allEmails) {
        console.error('Could not fetch emails for duplicate removal');
        return 0;
    }
    
    const seen = new Map();
    const duplicatesToRemove = [];
    
    allEmails.forEach(email => {
        const key = `${email.email_subject?.toLowerCase() || ''}_${JSON.stringify(email.email_from)}`;
        if (seen.has(key)) {
            // This is a duplicate - mark for removal
            duplicatesToRemove.push({
                id: email.id,
                subject: email.email_subject,
                created: email.created_at
            });
        } else {
            // First occurrence - keep it
            seen.set(key, email);
        }
    });
    
    console.log(`\nFound ${duplicatesToRemove.length} duplicate emails to remove...`);
    
    let totalRemoved = 0;
    for (const duplicate of duplicatesToRemove) {
        console.log(`  - Removing duplicate: "${duplicate.subject}" (ID: ${duplicate.id}) - Created: ${duplicate.created}`);
        
        const { error: deleteError } = await supabase
            .from('processed_emails')
            .delete()
            .eq('id', duplicate.id);
            
        if (deleteError) {
            console.error(`    ❌ Error removing ${duplicate.id}:`, deleteError);
        } else {
            console.log(`    ✅ Removed successfully`);
            totalRemoved++;
        }
    }
    
    console.log(`\n✅ Duplicate removal complete. Total removed: ${totalRemoved}`);
    return totalRemoved;
}

async function checkFailedEmails() {
    console.log('\n🔍 Examining failed emails...');
    
    const { data: failedEmails, error } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('processing_status', 'failed');
        
    if (error) {
        console.error('Error fetching failed emails:', error);
        return;
    }
    
    if (failedEmails.length === 0) {
        console.log('No failed emails found');
        return;
    }
    
    console.log(`\nFound ${failedEmails.length} failed emails:`);
    failedEmails.forEach((email, index) => {
        console.log(`${index + 1}. ID: ${email.id}`);
        console.log(`   Subject: ${email.email_subject}`);
        console.log(`   From: ${JSON.stringify(email.email_from)}`);
        console.log(`   Error: ${email.error_message || 'No error message'}`);
        console.log(`   Created: ${email.created_at}`);
        console.log('');
    });
}

async function performCleanup() {
    console.log('🚀 Starting database cleanup process...\n');
    
    try {
        // Step 1: Remove test emails
        const testEmailsRemoved = await removeTestEmails();
        
        // Step 2: Remove duplicates
        const duplicatesRemoved = await removeDuplicateEmails();
        
        // Step 3: Check failed emails
        await checkFailedEmails();
        
        // Step 4: Final summary
        console.log('\n📊 CLEANUP SUMMARY:');
        console.log(`   Test emails removed: ${testEmailsRemoved}`);
        console.log(`   Duplicate emails removed: ${duplicatesRemoved}`);
        console.log(`   Total emails removed: ${testEmailsRemoved + duplicatesRemoved}`);
        
        // Step 5: Show remaining emails count
        const { count, error } = await supabase
            .from('processed_emails')
            .select('*', { count: 'exact', head: true });
            
        if (!error) {
            console.log(`   Remaining emails: ${count || 0}`);
        }
        
    } catch (error) {
        console.error('❌ Cleanup failed:', error);
    }
}

// Check command line arguments
const args = process.argv.slice(2);
if (args.includes('--examine')) {
    // Run examination only
    examineDatabase().then(() => {
        console.log('\n✅ Database examination complete');
        process.exit(0);
    }).catch(error => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
} else if (args.includes('--cleanup')) {
    // Run cleanup
    performCleanup().then(() => {
        console.log('\n✅ Database cleanup complete');
        process.exit(0);
    }).catch(error => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
} else {
    console.log('Usage:');
    console.log('  node database-cleanup.mjs --examine    # Examine database only');
    console.log('  node database-cleanup.mjs --cleanup    # Perform cleanup operations');
    console.log('\nNo arguments provided. Running examination by default...');
    examineDatabase().then(() => {
        console.log('\n✅ Database examination complete');
        process.exit(0);
    }).catch(error => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
}