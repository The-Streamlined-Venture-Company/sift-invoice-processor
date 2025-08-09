import { pdf } from 'pdf-to-img';

/**
 * Convert PDF buffer to images (one per page)
 * @param {Buffer} pdfBuffer - PDF file buffer
 * @returns {Promise<Array>} Array of base64 encoded images
 */
export async function convertPDFToImages(pdfBuffer) {
  try {
    console.log('Converting PDF to images...');
    
    const images = [];
    let pageNum = 0;
    
    // Convert PDF buffer to images
    const document = await pdf(pdfBuffer, { scale: 2.0 }); // Higher scale for better quality
    
    for await (const image of document) {
      pageNum++;
      
      // Convert the image buffer to base64
      const base64Image = image.toString('base64');
      
      images.push({
        type: 'image/png',
        data: base64Image,
        pageNumber: pageNum
      });
      
      console.log(`  ✅ Converted page ${pageNum}`);
      
      // Limit to first 5 pages for large PDFs
      if (pageNum >= 5) break;
    }
    
    console.log(`✅ Successfully converted PDF to ${images.length} image(s)`);
    return images;
    
  } catch (error) {
    console.error('Error converting PDF to images:', error);
    throw error;
  }
}

export default {
  convertPDFToImages
};