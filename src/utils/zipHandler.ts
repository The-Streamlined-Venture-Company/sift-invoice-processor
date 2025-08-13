import AdmZip from 'adm-zip';

// Types and Interfaces
export interface ExtractedFile {
  filename: string;
  content: Buffer;
  contentType: string;
  size: number;
  originalPath: string;
}

export interface ZipFileInfo {
  name: string;
  size: number;
  type: string;
}

export interface ZipInfo {
  totalFiles: number;
  pdfCount: number;
  imageCount: number;
  otherCount: number;
  files: ZipFileInfo[];
}

// Content type mapping
type ContentType = 
  | 'application/pdf'
  | 'image/jpeg'
  | 'image/png' 
  | 'image/gif'
  | 'image/bmp'
  | 'image/tiff';

// Logger interface to match the global logger used in the original file
interface Logger {
  info: (message: string) => void;
  error: (message: string, error?: Error) => void;
}

// Declare global logger - this should match your actual logger implementation
declare const logger: Logger;

/**
 * Extract PDF and image files from a ZIP archive
 * 
 * @param zipBuffer - The ZIP file as a buffer
 * @param filename - Original ZIP filename for logging
 * @returns Array of extracted files with their content
 */
export function extractInvoiceFiles(zipBuffer: Buffer, filename: string): ExtractedFile[] {
  logger.info(`📦 Extracting ZIP file: ${filename}`);
  
  try {
    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();
    const extractedFiles: ExtractedFile[] = [];
    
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
    
    logger.info(`   Found ${zipEntries.length} entries in ZIP`);
    
    zipEntries.forEach((zipEntry) => {
      const entryName = zipEntry.entryName;
      
      // Skip directories
      if (zipEntry.isDirectory) {
        return;
      }
      
      // Skip excluded patterns
      if (excludePatterns.some(pattern => pattern.test(entryName))) {
        logger.info(`   ⏭️  Skipping: ${entryName} (system file)`);
        return;
      }
      
      // Check if it's a supported file type
      const extension = entryName.toLowerCase().substring(entryName.lastIndexOf('.'));
      if (supportedTypes.includes(extension)) {
        const data = zipEntry.getData();
        
        // Get just the filename without the path
        const fileName = entryName.split('/').pop()?.split('\\').pop() || entryName;
        
        // Determine content type
        let contentType: ContentType;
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
        } else {
          // This should not happen due to supportedTypes check, but TypeScript needs this
          contentType = 'application/pdf';
        }
        
        extractedFiles.push({
          filename: fileName,
          content: data,
          contentType: contentType,
          size: data.length,
          originalPath: entryName
        });
        
        logger.info(`   ✅ Extracted: ${fileName} (${contentType}, ${data.length} bytes)`);
      } else {
        logger.info(`   ⏭️  Skipping: ${entryName} (unsupported type: ${extension})`);
      }
    });
    
    logger.info(`📦 Extracted ${extractedFiles.length} invoice-relevant files from ZIP`);
    
    // Sort PDFs first (more likely to be invoices)
    extractedFiles.sort((a, b) => {
      if (a.contentType === 'application/pdf' && b.contentType !== 'application/pdf') return -1;
      if (a.contentType !== 'application/pdf' && b.contentType === 'application/pdf') return 1;
      return 0;
    });
    
    return extractedFiles;
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error(`❌ Error extracting ZIP file: ${errorMessage}`);
    throw new Error(`Failed to extract ZIP file: ${errorMessage}`);
  }
}

/**
 * Check if a file is a ZIP archive
 * 
 * @param buffer - File buffer to check
 * @returns True if the file is a ZIP
 */
export function isZipFile(buffer: Buffer): boolean {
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
 * @param zipBuffer - The ZIP file as a buffer
 * @returns Summary of ZIP contents or null if error
 */
export function getZipInfo(zipBuffer: Buffer): ZipInfo | null {
  try {
    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();
    
    const info: ZipInfo = {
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
        
        const fileName = name.split('/').pop()?.split('\\').pop() || name;
        info.files.push({
          name: fileName,
          size: zipEntry.header.size,
          type: extension
        });
      }
    });
    
    return info;
    
  } catch (error) {
    logger.error('Error reading ZIP info:', error instanceof Error ? error : new Error('Unknown error'));
    return null;
  }
}