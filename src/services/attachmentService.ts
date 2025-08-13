/**
 * Attachment Service
 * Handles all attachment-related operations including:
 * - Download from email providers
 * - ZIP file extraction
 * - File type detection
 * - Buffer management
 */

import { logger } from './logger.js';
import AdmZip from 'adm-zip';
import { Buffer } from 'buffer';

export interface Attachment {
  filename: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
  id?: string;
  contentId?: string;
}

export interface AttachmentMetadata {
  totalSize: number;
  fileCount: number;
  types: string[];
  hasZip: boolean;
  hasPdf: boolean;
  hasImages: boolean;
}

export class AttachmentService {
  private readonly MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024; // 25MB
  private readonly SUPPORTED_ARCHIVE_TYPES = ['.zip', '.rar', '.7z'];
  private readonly DOCUMENT_TYPES = ['.pdf', '.doc', '.docx', '.xls', '.xlsx'];
  private readonly IMAGE_TYPES = ['.jpg', '.jpeg', '.png', '.gif', '.bmp'];

  /**
   * Process attachments from email
   */
  async processAttachments(
    attachments: any[],
    options?: {
      extractZip?: boolean;
      filterTypes?: string[];
      maxSize?: number;
    }
  ): Promise<Attachment[]> {
    const opts = {
      extractZip: true,
      filterTypes: [],
      maxSize: this.MAX_ATTACHMENT_SIZE,
      ...options
    };

    const processedAttachments: Attachment[] = [];

    for (const attachment of attachments) {
      try {
        // Check size limit
        if (attachment.size > opts.maxSize) {
          logger.warn('Attachment exceeds size limit', {
            filename: attachment.filename,
            size: attachment.size,
            limit: opts.maxSize
          });
          continue;
        }

        // Convert to standard format
        const att: Attachment = {
          filename: attachment.filename || 'unnamed',
          mimetype: attachment.mimetype || this.detectMimeType(attachment.filename),
          buffer: attachment.buffer || attachment.content,
          size: attachment.size || attachment.buffer?.length || 0,
          id: attachment.id,
          contentId: attachment.contentId
        };

        // Check if it's a ZIP and should be extracted
        if (opts.extractZip && this.isArchive(att.filename)) {
          const extracted = await this.extractArchive(att);
          processedAttachments.push(...extracted);
        } else {
          processedAttachments.push(att);
        }
      } catch (error) {
        logger.error('Failed to process attachment', error, {
          filename: attachment.filename
        });
      }
    }

    // Filter by type if specified
    if (opts.filterTypes?.length > 0) {
      return processedAttachments.filter(att => 
        opts.filterTypes!.some(type => 
          att.mimetype.includes(type) || att.filename.endsWith(type)
        )
      );
    }

    return processedAttachments;
  }

  /**
   * Extract files from archive
   */
  private async extractArchive(archive: Attachment): Promise<Attachment[]> {
    const extracted: Attachment[] = [];

    try {
      if (archive.filename.toLowerCase().endsWith('.zip')) {
        const zip = new AdmZip(archive.buffer);
        const entries = zip.getEntries();

        for (const entry of entries) {
          if (entry.isDirectory) continue;

          const filename = entry.entryName;
          const buffer = entry.getData();
          
          extracted.push({
            filename: `${archive.filename}/${filename}`,
            mimetype: this.detectMimeType(filename),
            buffer,
            size: buffer.length
          });

          logger.debug('Extracted file from ZIP', {
            archive: archive.filename,
            file: filename,
            size: buffer.length
          });
        }
      }
      // Add support for other archive types here
    } catch (error) {
      logger.error('Failed to extract archive', error, {
        filename: archive.filename
      });
      // Return the original archive if extraction fails
      return [archive];
    }

    return extracted.length > 0 ? extracted : [archive];
  }

  /**
   * Detect MIME type from filename
   */
  private detectMimeType(filename: string): string {
    const ext = filename.toLowerCase().split('.').pop() || '';
    
    const mimeTypes: Record<string, string> = {
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'zip': 'application/zip',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'txt': 'text/plain',
      'csv': 'text/csv',
      'json': 'application/json'
    };

    return mimeTypes[ext] || 'application/octet-stream';
  }

  /**
   * Check if file is an archive
   */
  private isArchive(filename: string): boolean {
    return this.SUPPORTED_ARCHIVE_TYPES.some(ext => 
      filename.toLowerCase().endsWith(ext)
    );
  }

  /**
   * Check if file is a document
   */
  isDocument(filename: string): boolean {
    return this.DOCUMENT_TYPES.some(ext => 
      filename.toLowerCase().endsWith(ext)
    );
  }

  /**
   * Check if file is an image
   */
  isImage(filename: string): boolean {
    return this.IMAGE_TYPES.some(ext => 
      filename.toLowerCase().endsWith(ext)
    );
  }

  /**
   * Get metadata about attachments
   */
  getMetadata(attachments: Attachment[]): AttachmentMetadata {
    const types = new Set<string>();
    let totalSize = 0;
    let hasZip = false;
    let hasPdf = false;
    let hasImages = false;

    for (const att of attachments) {
      totalSize += att.size;
      types.add(att.mimetype);
      
      if (this.isArchive(att.filename)) hasZip = true;
      if (att.mimetype === 'application/pdf') hasPdf = true;
      if (this.isImage(att.filename)) hasImages = true;
    }

    return {
      totalSize,
      fileCount: attachments.length,
      types: Array.from(types),
      hasZip,
      hasPdf,
      hasImages
    };
  }

  /**
   * Filter attachments by document type
   */
  filterDocuments(attachments: Attachment[]): Attachment[] {
    return attachments.filter(att => 
      this.isDocument(att.filename) || att.mimetype === 'application/pdf'
    );
  }

  /**
   * Download attachment from URL (for external email providers)
   */
  async downloadAttachment(url: string, headers?: Record<string, string>): Promise<Attachment> {
    try {
      const response = await fetch(url, { headers });
      
      if (!response.ok) {
        throw new Error(`Failed to download: ${response.statusText}`);
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      const filename = this.extractFilenameFromHeaders(response.headers) || 'download';
      const mimetype = response.headers.get('content-type') || 'application/octet-stream';

      return {
        filename,
        mimetype,
        buffer,
        size: buffer.length
      };
    } catch (error) {
      logger.error('Failed to download attachment', error, { url });
      throw error;
    }
  }

  /**
   * Extract filename from Content-Disposition header
   */
  private extractFilenameFromHeaders(headers: Headers): string | null {
    const disposition = headers.get('content-disposition');
    if (!disposition) return null;

    const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch) {
      return filenameMatch[1].replace(/['"]/g, '');
    }

    return null;
  }

  /**
   * Validate attachment before processing
   */
  validateAttachment(attachment: Attachment): boolean {
    // Check if has required fields
    if (!attachment.buffer || !attachment.filename) {
      logger.warn('Invalid attachment: missing required fields', {
        hasBuffer: !!attachment.buffer,
        hasFilename: !!attachment.filename
      });
      return false;
    }

    // Check size
    if (attachment.size > this.MAX_ATTACHMENT_SIZE) {
      logger.warn('Attachment too large', {
        filename: attachment.filename,
        size: attachment.size,
        limit: this.MAX_ATTACHMENT_SIZE
      });
      return false;
    }

    // Check for potentially dangerous files
    const dangerousExtensions = ['.exe', '.bat', '.cmd', '.com', '.scr'];
    if (dangerousExtensions.some(ext => attachment.filename.toLowerCase().endsWith(ext))) {
      logger.warn('Potentially dangerous file type', {
        filename: attachment.filename
      });
      return false;
    }

    return true;
  }

  /**
   * Convert attachments to database format
   */
  toDatabaseFormat(attachments: Attachment[]): any[] {
    return attachments.map(att => ({
      filename: att.filename,
      mimetype: att.mimetype,
      size: att.size,
      id: att.id,
      contentId: att.contentId
    }));
  }
}

// Export singleton instance
export const attachmentService = new AttachmentService();

export default attachmentService;