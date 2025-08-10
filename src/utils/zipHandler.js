import AdmZip from 'adm-zip';

/**
 * Extract PDF and image files from a ZIP archive
 * 
 * @param {Buffer} zipBuffer - The ZIP file as a buffer
 * @param {string} filename - Original ZIP filename for logging
 * @returns {Array} Array of extracted files with their content
 */
export function extractInvoiceFiles(zipBuffer, filename) {
  console.log(`📦 Extracting ZIP file: ${filename}`);
  
  try {
    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();
    const extractedFiles = [];
    
    // File types we want to process for invoices
    const supportedTypes = [
      '.pdf',
      '.jpg', '.jpeg',
      '.png',
      '.gif',
      '.bmp',
      '.tiff', '.tif'
    ];
    
    // Common patterns that indicate non-invoice files
    const excludePatterns = [
      /^__MACOSX/,          // Mac OS hidden files
      /^\.DS_Store/,        // Mac OS store files
      /Thumbs\.db$/i,       // Windows thumbnails
      /desktop\.ini$/i,     // Windows folder settings
      /^\./,                // Hidden files
      /^~\$/,               // Temporary files
    ];
    
    console.log(`   Found ${zipEntries.length} entries in ZIP`);
    
    zipEntries.forEach((zipEntry) => {
      const entryName = zipEntry.entryName;
      
      // Skip directories
      if (zipEntry.isDirectory) {
        return;
      }
      
      // Skip excluded patterns
      if (excludePatterns.some(pattern => pattern.test(entryName))) {
        console.log(`   ⏭️  Skipping: ${entryName} (system file)`);
        return;
      }
      
      // Check if it's a supported file type
      const extension = entryName.toLowerCase().substring(entryName.lastIndexOf('.'));
      if (supportedTypes.includes(extension)) {
        const data = zipEntry.getData();
        
        // Get just the filename without the path
        const fileName = entryName.split('/').pop().split('\\').pop();
        
        // Determine content type
        let contentType;
        if (extension === '.pdf') {
          contentType = 'application/pdf';
        } else if (['.jpg', '.jpeg'].includes(extension)) {
          contentType = 'image/jpeg';
        } else if (extension === '.png') {
          contentType = 'image/png';
        } else if (extension === '.gif') {
          contentType = 'image/gif';
        } else if (extension === '.bmp') {
          contentType = 'image/bmp';
        } else if (['.tiff', '.tif'].includes(extension)) {
          contentType = 'image/tiff';
        }
        
        extractedFiles.push({
          filename: fileName,
          content: data,
          contentType: contentType,
          size: data.length,
          originalPath: entryName
        });
        
        console.log(`   ✅ Extracted: ${fileName} (${contentType}, ${data.length} bytes)`);
      } else {
        console.log(`   ⏭️  Skipping: ${entryName} (unsupported type: ${extension})`);
      }
    });
    
    console.log(`📦 Extracted ${extractedFiles.length} invoice-relevant files from ZIP`);
    
    // Sort PDFs first (more likely to be invoices)
    extractedFiles.sort((a, b) => {
      if (a.contentType === 'application/pdf' && b.contentType !== 'application/pdf') return -1;
      if (a.contentType !== 'application/pdf' && b.contentType === 'application/pdf') return 1;
      return 0;
    });
    
    return extractedFiles;
    
  } catch (error) {
    console.error(`❌ Error extracting ZIP file: ${error.message}`);
    throw new Error(`Failed to extract ZIP file: ${error.message}`);
  }
}

/**
 * Check if a file is a ZIP archive
 * 
 * @param {Buffer} buffer - File buffer to check
 * @returns {boolean} True if the file is a ZIP
 */
export function isZipFile(buffer) {
  if (!buffer || buffer.length < 4) {
    return false;
  }
  
  // ZIP files start with PK (0x504B)
  // Specifically: PK\x03\x04 or PK\x05\x06 (empty) or PK\x07\x08 (spanned)
  return buffer[0] === 0x50 && buffer[1] === 0x4B && 
         (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
}

/**
 * Get a readable summary of ZIP contents
 * 
 * @param {Buffer} zipBuffer - The ZIP file as a buffer
 * @returns {Object} Summary of ZIP contents
 */
export function getZipInfo(zipBuffer) {
  try {
    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();
    
    const info = {
      totalFiles: 0,
      pdfCount: 0,
      imageCount: 0,
      otherCount: 0,
      files: []
    };
    
    zipEntries.forEach((zipEntry) => {
      if (!zipEntry.isDirectory) {
        const name = zipEntry.entryName;
        const extension = name.toLowerCase().substring(name.lastIndexOf('.'));
        
        info.totalFiles++;
        
        if (extension === '.pdf') {
          info.pdfCount++;
        } else if (['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.tif'].includes(extension)) {
          info.imageCount++;
        } else {
          info.otherCount++;
        }
        
        info.files.push({
          name: name.split('/').pop().split('\\').pop(),
          size: zipEntry.header.size,
          type: extension
        });
      }
    });
    
    return info;
    
  } catch (error) {
    console.error('Error reading ZIP info:', error);
    return null;
  }
}