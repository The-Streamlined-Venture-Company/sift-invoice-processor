import { pdf } from 'pdf-to-img';
import { logger } from './logger.js';

interface ConvertedImage {
  type: string;
  data: string;
  pageNumber: number;
}

/**
 * Convert PDF buffer to images (one per page)
 */
export async function convertPDFToImages(pdfBuffer: Buffer): Promise<ConvertedImage[]> {
  try {
    logger.info('Converting PDF to images...');
    
    const images: ConvertedImage[] = [];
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
      
      logger.info(`  ✅ Converted page ${pageNum}`);
      
      // Limit to first 5 pages for large PDFs
      if (pageNum >= 5) break;
    }
    
    logger.info(`✅ Successfully converted PDF to ${images.length} image(s)`);
    return images;
    
  } catch (error) {
    logger.error('Error converting PDF to images:', error);
    throw error;
  }
}

export default {
  convertPDFToImages
};