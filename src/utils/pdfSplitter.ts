import { PDFDocument } from 'pdf-lib';

// Types and Interfaces
export interface PageRange {
  start: number;
  end: number;
}

export interface PDFChunk {
  buffer: Buffer;
  pageRange: PageRange;
  totalPages: number;
  chunkIndex: number;
  totalChunks: number;
  error?: string;
}

// Logger interface to match the global logger used in the original file
interface Logger {
  info: (message: string) => void;
  error: (message: string, error?: Error) => void;
}

// Declare global logger - this should match your actual logger implementation
declare const logger: Logger;

/**
 * Split a PDF into smaller chunks for better processing
 * @param pdfBuffer - The PDF buffer to split
 * @param maxPagesPerChunk - Maximum pages per chunk (default 25)
 * @returns Array of PDF chunks with metadata
 */
export async function splitPDFIntoChunks(
  pdfBuffer: Buffer, 
  maxPagesPerChunk: number = 25
): Promise<PDFChunk[]> {
  try {
    // Load the PDF
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const totalPages = pdfDoc.getPageCount();
    
    logger.info(`📄 PDF has ${totalPages} pages`);
    
    // If PDF is small enough, return as is
    if (totalPages <= maxPagesPerChunk) {
      return [{
        buffer: pdfBuffer,
        pageRange: { start: 1, end: totalPages },
        totalPages: totalPages,
        chunkIndex: 0,
        totalChunks: 1
      }];
    }
    
    // Calculate number of chunks needed
    const numChunks = Math.ceil(totalPages / maxPagesPerChunk);
    logger.info(`📊 Splitting into ${numChunks} chunks of max ${maxPagesPerChunk} pages each`);
    
    const chunks: PDFChunk[] = [];
    
    for (let i = 0; i < numChunks; i++) {
      const startPage = i * maxPagesPerChunk;
      const endPage = Math.min((i + 1) * maxPagesPerChunk, totalPages);
      
      // Create a new PDF with just these pages
      const newPdf = await PDFDocument.create();
      const pages = await newPdf.copyPages(
        pdfDoc, 
        Array.from({ length: endPage - startPage }, (_, j) => startPage + j)
      );
      
      pages.forEach(page => newPdf.addPage(page));
      
      const chunkBuffer = await newPdf.save();
      
      chunks.push({
        buffer: Buffer.from(chunkBuffer),
        pageRange: { 
          start: startPage + 1, // 1-indexed for display
          end: endPage 
        },
        totalPages: endPage - startPage,
        chunkIndex: i,
        totalChunks: numChunks
      });
      
      logger.info(`   ✅ Chunk ${i + 1}/${numChunks}: Pages ${startPage + 1}-${endPage}`);
    }
    
    return chunks;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Error splitting PDF:', error instanceof Error ? error : new Error(errorMessage));
    
    // If splitting fails, return the original
    return [{
      buffer: pdfBuffer,
      pageRange: { start: 1, end: -1 },
      totalPages: -1,
      chunkIndex: 0,
      totalChunks: 1,
      error: errorMessage
    }];
  }
}

/**
 * Check if a PDF should be split based on page count
 * @param pdfBuffer - The PDF buffer to check
 * @param threshold - Page count threshold for splitting (default 25)
 * @returns Whether the PDF should be split
 */
export async function shouldSplitPDF(pdfBuffer: Buffer, threshold: number = 25): Promise<boolean> {
  try {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pageCount = pdfDoc.getPageCount();
    return pageCount > threshold;
  } catch (error) {
    logger.error('Error checking PDF:', error instanceof Error ? error : new Error('Unknown error'));
    return false;
  }
}