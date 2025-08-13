/**
 * Webhook Types
 */

export interface AgentMailWebhookEvent {
  event: 'message.received' | 'message.sent' | 'message.failed';
  data: AgentMailMessage;
  timestamp?: string;
}

export interface AgentMailMessage {
  id?: string;
  message_id?: string;
  thread_id?: string;
  inbox_id?: string;
  from?: string | EmailAddress | EmailAddress[];
  to?: string | EmailAddress | EmailAddress[];
  subject?: string;
  text?: string;
  body?: string;
  html?: string;
  headers?: Record<string, string>;
  attachments?: AgentMailAttachment[];
}

export interface EmailAddress {
  email: string;
  name?: string;
}

export interface AgentMailAttachment {
  id?: string;
  filename: string;
  content_type?: string;
  mimetype?: string;
  size?: number;
  url?: string;
  content?: string;
  buffer?: Buffer;
}

export interface ProcessedEmailData {
  from: string;
  to: string;
  subject: string;
  body: string;
  html?: string;
  attachments: ProcessedAttachment[];
  headers: Record<string, string>;
  messageId?: string;
  threadId?: string;
}

export interface ProcessedAttachment {
  filename: string;
  mimetype: string;
  buffer: Buffer;
  size?: number;
}

export interface WebhookResponse {
  success: boolean;
  message?: string;
  processedId?: string;
  duplicate?: boolean;
  existingId?: string;
  rejected?: boolean;
  reason?: string;
  error?: string;
  details?: string;
}