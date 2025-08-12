#!/usr/bin/env node

/**
 * Find ALL emails with attachments and analyze them
 */

import { supabase } from '../src/utils/supabaseServer.js';

async function findAllAttachmentTypes() {
  console.log('🔍 Analyzing ALL emails for attachment patterns...\n');
  
  // Get ALL emails with attachments
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .not('attachments', 'is', null)
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  console.log(`Found ${emails.length} emails with attachments\n`);
  
  // Categorize by attachment patterns
  const patterns = {
    multiplePDFs: [],
    zipFiles: [],
    mixedTypes: [],
    imagesOnly: [],
    singlePDF: []
  };
  
  emails.forEach(email => {
    const attachments = email.attachments || [];
    if (attachments.length === 0) return;
    
    const pdfCount = attachments.filter(a => 
      a.mimetype === 'application/pdf' || 
      a.filename?.toLowerCase().endsWith('.pdf')
    ).length;
    
    const zipCount = attachments.filter(a => 
      a.mimetype === 'application/zip' || 
      a.mimetype === 'application/x-zip-compressed' ||
      a.filename?.toLowerCase().endsWith('.zip')
    ).length;
    
    const imageCount = attachments.filter(a => 
      a.mimetype?.startsWith('image/') ||
      a.filename?.match(/\.(jpg|jpeg|png|gif)$/i)
    ).length;
    
    const otherCount = attachments.length - pdfCount - zipCount - imageCount;
    
    // Categorize
    if (zipCount > 0) {
      patterns.zipFiles.push({
        id: email.id,
        subject: email.email_subject,
        attachments: attachments.map(a => a.filename),
        zipFile: attachments.find(a => a.filename?.endsWith('.zip'))?.filename
      });
    } else if (pdfCount > 1) {
      patterns.multiplePDFs.push({
        id: email.id,
        subject: email.email_subject,
        pdfCount,
        files: attachments.filter(a => a.mimetype === 'application/pdf').map(a => a.filename)
      });
    } else if (pdfCount > 0 && (imageCount > 0 || otherCount > 0)) {
      patterns.mixedTypes.push({
        id: email.id,
        subject: email.email_subject,
        types: { pdf: pdfCount, image: imageCount, other: otherCount },
        files: attachments.map(a => `${a.filename} (${a.mimetype})`)
      });
    } else if (imageCount > 0 && pdfCount === 0) {
      patterns.imagesOnly.push({
        id: email.id,
        subject: email.email_subject,
        imageCount,
        files: attachments.map(a => a.filename)
      });
    } else if (pdfCount === 1) {
      patterns.singlePDF.push({
        id: email.id,
        subject: email.email_subject,
        filename: attachments[0].filename
      });
    }
  });
  
  // Report findings
  console.log('=' .repeat(60));
  console.log('ATTACHMENT PATTERN ANALYSIS');
  console.log('=' .repeat(60));
  
  console.log(`\n📑 MULTIPLE PDFs: ${patterns.multiplePDFs.length}`);
  if (patterns.multiplePDFs.length > 0) {
    patterns.multiplePDFs.slice(0, 3).forEach(e => {
      console.log(`   ID: ${e.id}`);
      console.log(`   Subject: ${e.subject}`);
      console.log(`   PDFs: ${e.pdfCount} - ${e.files.join(', ')}`);
      console.log();
    });
  }
  
  console.log(`\n📦 ZIP FILES: ${patterns.zipFiles.length}`);
  if (patterns.zipFiles.length > 0) {
    patterns.zipFiles.slice(0, 3).forEach(e => {
      console.log(`   ID: ${e.id}`);
      console.log(`   Subject: ${e.subject}`);
      console.log(`   ZIP: ${e.zipFile}`);
      console.log();
    });
  }
  
  console.log(`\n🎨 MIXED FILE TYPES: ${patterns.mixedTypes.length}`);
  if (patterns.mixedTypes.length > 0) {
    patterns.mixedTypes.slice(0, 3).forEach(e => {
      console.log(`   ID: ${e.id}`);
      console.log(`   Subject: ${e.subject}`);
      console.log(`   Types: PDF:${e.types.pdf}, Image:${e.types.image}, Other:${e.types.other}`);
      console.log(`   Files: ${e.files.slice(0, 3).join(', ')}`);
      console.log();
    });
  }
  
  console.log(`\n🖼️ IMAGES ONLY: ${patterns.imagesOnly.length}`);
  if (patterns.imagesOnly.length > 0) {
    patterns.imagesOnly.slice(0, 3).forEach(e => {
      console.log(`   ID: ${e.id}`);
      console.log(`   Subject: ${e.subject}`);
      console.log(`   Images: ${e.imageCount}`);
      console.log();
    });
  }
  
  console.log(`\n📄 SINGLE PDF: ${patterns.singlePDF.length}`);
  
  return patterns;
}

findAllAttachmentTypes().catch(console.error);