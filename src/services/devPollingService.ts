import fetch from 'node-fetch';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { logger } from './logger.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROCESSED_IDS_FILE = path.join(__dirname, '../../.dev-processed-emails.json');
const POLL_INTERVAL = parseInt(process.env.DEV_POLL_INTERVAL || '30000'); // 30 seconds default
const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';
const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';

interface Thread {
  thread_id: string;
  subject: string;
  timestamp: string;
  senders?: string[];
  preview?: string;
}

interface ThreadData {
  threads?: Thread[];
  preview?: string;
  attachments?: any[];
  messages?: Array<{ attachments?: any[] }>;
}

interface WebhookData {
  event: string;
  data: {
    thread_id: string;
    message_id: string;
    id: string;
    from: Array<{ email: string }>;
    to: Array<{ email: string }>;
    subject: string;
    text: string;
    attachments: any[];
  };
}

interface WebhookResponse {
  success: boolean;
  duplicate?: boolean;
}

class DevPollingService {
  private isRunning: boolean;
  private processedIds: Set<string>;
  private pollInterval: NodeJS.Timeout | null;

  constructor() {
    this.isRunning = false;
    this.processedIds = new Set();
    this.pollInterval = null;
  }

  async loadProcessedIds(): Promise<void> {
    try {
      const data = await fs.readFile(PROCESSED_IDS_FILE, 'utf-8');
      this.processedIds = new Set(JSON.parse(data));
    } catch (error) {
      // File doesn't exist yet, that's okay
      this.processedIds = new Set();
    }
  }

  async saveProcessedIds(): Promise<void> {
    try {
      await fs.writeFile(
        PROCESSED_IDS_FILE, 
        JSON.stringify([...this.processedIds], null, 2)
      );
    } catch (error) {
      logger.error('Failed to save processed IDs:', error);
    }
  }

  async checkForNewEmails(): Promise<void> {
    try {
      logger.info('🔍 Checking for new emails...');
      const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
        headers: {
          'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
        }
      });

      if (!response.ok) {
        throw new Error(`AgentMail API error: ${response.status}`);
      }

      const data: ThreadData = await response.json();
      logger.info(`📧 Found ${data.threads?.length || 0} total threads`);
      
      if (data.threads && data.threads.length > 0) {
        let newEmailCount = 0;
        
        // SAFETY: Only process emails from the last 24 hours (for testing - change to 2 hours in production)
        const timeWindowAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recentThreads = data.threads.filter(thread => {
          const threadDate = new Date(thread.timestamp);
          return threadDate > timeWindowAgo;
        });
        logger.info(`   Recent threads (< 24 hours): ${recentThreads.length}`);
        logger.info(`   Already processed: ${this.processedIds.size}`);
        
        // SAFETY: Limit to 5 emails per poll cycle
        const threadsToProcess = recentThreads
          .filter(thread => !this.processedIds.has(thread.thread_id))
          .slice(0, 5);
        
        if (threadsToProcess.length > 0) {
          logger.info(`📨 Found ${threadsToProcess.length} new email(s) to process`);
        } else if (recentThreads.length > 0) {
          logger.info(`✅ No new emails (${recentThreads.length} recent, all processed)`);
        }
        
        for (const thread of threadsToProcess) {
          logger.info(`📨 Processing: ${thread.subject}`);
          
          // Get full thread details
          const threadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${thread.thread_id}`, {
            headers: {
              'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
            }
          });
          
          if (!threadResponse.ok) {
            logger.error(`❌ Failed to fetch thread details: ${threadResponse.status}`);
            continue;
          }
          
          const threadData: ThreadData = await threadResponse.json();
          
          // Send to webhook (same format as poll-agentmail.js)
          const webhookData: WebhookData = {
            event: 'message.received',
            data: {
              thread_id: thread.thread_id,
              message_id: thread.thread_id,
              id: thread.thread_id,
              from: thread.senders?.map(s => ({ 
                email: s.match(/<(.+)>/)?.[1] || s 
              })) || [],
              to: [{ email: INBOX_ID }],
              subject: thread.subject,
              text: threadData.preview || '',
              attachments: threadData.attachments || threadData.messages?.[0]?.attachments || []
            }
          };
          
          try {
            const webhookResponse = await fetch(WEBHOOK_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify(webhookData)
            });
            
            const result: WebhookResponse = await webhookResponse.json();
            
            if (result.duplicate) {
              logger.info(`⚠️  Already in database: ${thread.subject}`);
            } else {
              logger.info(`✅ Processed: ${result.success ? 'Success' : 'Failed'}`);
              newEmailCount++;
            }
          } catch (error: any) {
            console.error(`❌ Error processing ${thread.subject}:`, error.message);
          }
          
          // Mark as processed
          this.processedIds.add(thread.thread_id);
          
          // Add small delay between processing
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        if (newEmailCount > 0) {
          logger.info(`📊 Processed ${newEmailCount} new email(s)`);
          await this.saveProcessedIds();
        }
        
        // Keep only recent thread IDs to prevent file from growing too large
        if (this.processedIds.size > 200) {
          const idsArray = Array.from(this.processedIds);
          this.processedIds = new Set(idsArray.slice(-100));
          await this.saveProcessedIds();
        }
      }
    } catch (error: any) {
      console.error('❌ Polling error:', error.message);
    }
  }

  async start(): Promise<void> {
    // CRITICAL: Only run in development
    if (process.env.NODE_ENV === 'production') {
      logger.info('🚫 Dev polling disabled in production (using webhooks)');
      return;
    }

    // Check if explicitly disabled
    if (process.env.DISABLE_DEV_POLLING === 'true') {
      logger.info('🚫 Dev polling explicitly disabled');
      return;
    }

    logger.info('🔄 Starting development email polling service');
    logger.info(`📧 Monitoring: ${INBOX_ID}`);
    logger.info(`⏱️  Poll interval: ${POLL_INTERVAL / 1000} seconds`);
    
    this.isRunning = true;
    await this.loadProcessedIds();
    
    // Initial poll
    await this.checkForNewEmails();
    
    // Set up interval
    this.pollInterval = setInterval(() => {
      if (this.isRunning) {
        this.checkForNewEmails();
      }
    }, POLL_INTERVAL);
  }

  stop(): void {
    logger.info('🛑 Stopping development polling service');
    this.isRunning = false;
    
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

// Singleton instance
let devPollingService: DevPollingService | null = null;

export function startDevPolling(): Promise<void> {
  if (!devPollingService) {
    devPollingService = new DevPollingService();
  }
  return devPollingService.start();
}

export function stopDevPolling(): void {
  if (devPollingService) {
    devPollingService.stop();
  }
}

export default DevPollingService;