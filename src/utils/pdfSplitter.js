import { PDFDocument } from 'pdf-lib';

/**
 * Split a PDF into smaller chunks for better processing
 * @param {Buffer} pdfBuffer - The PDF buffer to split
 * @param {number} maxPagesPerChunk - Maximum pages per chunk (default 25)
 * @returns {Promise<Array>} Array of PDF chunks with metadata
 */
export async function splitPDFIntoChunks(pdfBuffer, maxPagesPerChunk = 25) {
  try {
    // Load the PDF
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const totalPages = pdfDoc.getPageCount();
    
    console.log(`📄 PDF has ${totalPages} pages`);
    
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
    console.log(`📊 Splitting into ${numChunks} chunks of max ${maxPagesPerChunk} pages each`);
    
    const chunks = [];
    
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
      
      console.log(`   ✅ Chunk ${i + 1}/${numChunks}: Pages ${startPage + 1}-${endPage}`);
    }
    
    return chunks;
  } catch (error) {
    console.error('Error splitting PDF:', error);
    // If splitting fails, return the original
    return [{
      buffer: pdfBuffer,
      pageRange: { start: 1, end: -1 },
      totalPages: -1,
      chunkIndex: 0,
      totalChunks: 1,
      error: error.message
    }];
  }
}

/**
 * Check if a PDF should be split based on page count
 * @param {Buffer} pdfBuffer - The PDF buffer to check
 * @returns {Promise<boolean>} Whether the PDF should be split
 */
export async function shouldSplitPDF(pdfBuffer, threshold = 25) {
  try {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pageCount = pdfDoc.getPageCount();
    return pageCount > threshold;
  } catch (error) {
    console.error('Error checking PDF:', error);
    return false;
  }
}