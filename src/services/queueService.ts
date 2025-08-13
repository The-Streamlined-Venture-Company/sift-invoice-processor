/**
 * Queue Service
 * Manages processing queues and job scheduling
 */

import { logger } from './logger.js';
import { db } from '../repositories/database.repository.js';
import EventEmitter from 'events';

export enum JobStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  RETRYING = 'retrying'
}

export enum JobPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  CRITICAL = 3
}

export interface Job {
  id: string;
  type: string;
  data: any;
  status: JobStatus;
  priority: JobPriority;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
  result?: any;
  nextRetryAt?: Date;
}

export interface QueueOptions {
  concurrency?: number;
  pollInterval?: number;
  maxRetries?: number;
  retryDelay?: number;
  staleTimeout?: number;
}

export type JobProcessor = (job: Job) => Promise<any>;

export class QueueService extends EventEmitter {
  private queues: Map<string, Job[]> = new Map();
  private processors: Map<string, JobProcessor> = new Map();
  private processing: Map<string, Set<string>> = new Map();
  private options: Required<QueueOptions>;
  private pollTimer?: NodeJS.Timeout;
  private isRunning = false;

  constructor(options?: QueueOptions) {
    super();
    
    this.options = {
      concurrency: 3,
      pollInterval: 1000,
      maxRetries: 3,
      retryDelay: 5000,
      staleTimeout: 60000,
      ...options
    };
  }

  /**
   * Register a job processor
   */
  registerProcessor(jobType: string, processor: JobProcessor): void {
    this.processors.set(jobType, processor);
    
    // Initialize queue and processing set for this type
    if (!this.queues.has(jobType)) {
      this.queues.set(jobType, []);
      this.processing.set(jobType, new Set());
    }

    logger.info('Registered job processor', { jobType });
  }

  /**
   * Add a job to the queue
   */
  async addJob(
    type: string,
    data: any,
    options?: {
      priority?: JobPriority;
      maxAttempts?: number;
      delay?: number;
    }
  ): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: Job = {
      id: jobId,
      type,
      data,
      status: JobStatus.PENDING,
      priority: options?.priority || JobPriority.NORMAL,
      attempts: 0,
      maxAttempts: options?.maxAttempts || this.options.maxRetries,
      createdAt: new Date(),
      nextRetryAt: options?.delay ? new Date(Date.now() + options.delay) : undefined
    };

    // Add to queue
    const queue = this.queues.get(type) || [];
    queue.push(job);
    
    // Sort by priority (higher priority first)
    queue.sort((a, b) => b.priority - a.priority);
    
    this.queues.set(type, queue);

    logger.info('Job added to queue', {
      jobId,
      type,
      priority: job.priority,
      queueSize: queue.length
    });

    this.emit('job:added', job);

    // Start processing if not already running
    if (!this.isRunning) {
      this.start();
    }

    return jobId;
  }

  /**
   * Start queue processing
   */
  start(): void {
    if (this.isRunning) return;

    this.isRunning = true;
    logger.info('Queue service started');

    // Start polling
    this.pollTimer = setInterval(() => {
      this.processQueues();
    }, this.options.pollInterval);

    // Process immediately
    this.processQueues();
  }

  /**
   * Stop queue processing
   */
  stop(): void {
    if (!this.isRunning) return;

    this.isRunning = false;
    
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = undefined;
    }

    logger.info('Queue service stopped');
  }

  /**
   * Process all queues
   */
  private async processQueues(): Promise<void> {
    for (const [type, queue] of this.queues.entries()) {
      await this.processQueue(type, queue);
    }

    // Check for stale jobs
    this.checkStaleJobs();
  }

  /**
   * Process a specific queue
   */
  private async processQueue(type: string, queue: Job[]): Promise<void> {
    const processor = this.processors.get(type);
    if (!processor) return;

    const processing = this.processing.get(type) || new Set();
    const availableSlots = this.options.concurrency - processing.size;

    if (availableSlots <= 0) return;

    // Get jobs ready to process
    const now = new Date();
    const readyJobs = queue
      .filter(job => 
        job.status === JobStatus.PENDING &&
        (!job.nextRetryAt || job.nextRetryAt <= now)
      )
      .slice(0, availableSlots);

    for (const job of readyJobs) {
      // Mark as processing
      job.status = JobStatus.PROCESSING;
      job.startedAt = new Date();
      processing.add(job.id);

      logger.debug('Processing job', {
        jobId: job.id,
        type: job.type,
        attempt: job.attempts + 1
      });

      // Process asynchronously
      this.processJob(job, processor)
        .finally(() => {
          processing.delete(job.id);
          
          // Remove from queue if completed or failed permanently
          if (job.status === JobStatus.COMPLETED || 
              (job.status === JobStatus.FAILED && job.attempts >= job.maxAttempts)) {
            const index = queue.findIndex(j => j.id === job.id);
            if (index !== -1) {
              queue.splice(index, 1);
            }
          }
        });
    }

    this.processing.set(type, processing);
  }

  /**
   * Process a single job
   */
  private async processJob(job: Job, processor: JobProcessor): Promise<void> {
    try {
      job.attempts++;
      
      const result = await processor(job);
      
      job.status = JobStatus.COMPLETED;
      job.completedAt = new Date();
      job.result = result;

      logger.info('Job completed', {
        jobId: job.id,
        type: job.type,
        processingTime: job.completedAt.getTime() - job.startedAt!.getTime()
      });

      this.emit('job:completed', job);
    } catch (error) {
      logger.error('Job failed', error, {
        jobId: job.id,
        type: job.type,
        attempt: job.attempts
      });

      if (job.attempts < job.maxAttempts) {
        // Retry with exponential backoff
        job.status = JobStatus.RETRYING;
        job.nextRetryAt = new Date(
          Date.now() + this.options.retryDelay * Math.pow(2, job.attempts - 1)
        );
        job.error = error instanceof Error ? error.message : String(error);

        logger.info('Job scheduled for retry', {
          jobId: job.id,
          attempt: job.attempts,
          nextRetry: job.nextRetryAt.toISOString()
        });

        this.emit('job:retry', job);
      } else {
        // Permanent failure
        job.status = JobStatus.FAILED;
        job.completedAt = new Date();
        job.error = error instanceof Error ? error.message : String(error);

        logger.error('Job failed permanently', null, {
          jobId: job.id,
          type: job.type,
          attempts: job.attempts
        });

        this.emit('job:failed', job);
      }
    }
  }

  /**
   * Check for stale jobs (stuck in processing)
   */
  private checkStaleJobs(): void {
    const now = Date.now();

    for (const [type, queue] of this.queues.entries()) {
      for (const job of queue) {
        if (job.status === JobStatus.PROCESSING && job.startedAt) {
          const processingTime = now - job.startedAt.getTime();
          
          if (processingTime > this.options.staleTimeout) {
            logger.warn('Stale job detected', {
              jobId: job.id,
              type: job.type,
              processingTime
            });

            // Reset to pending for retry
            job.status = JobStatus.PENDING;
            job.startedAt = undefined;
            
            // Remove from processing set
            const processing = this.processing.get(type);
            if (processing) {
              processing.delete(job.id);
            }

            this.emit('job:stale', job);
          }
        }
      }
    }
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): Job | undefined {
    for (const queue of this.queues.values()) {
      const job = queue.find(j => j.id === jobId);
      if (job) return job;
    }
    return undefined;
  }

  /**
   * Get queue statistics
   */
  getStatistics(): Record<string, any> {
    const stats: Record<string, any> = {
      isRunning: this.isRunning,
      queues: {}
    };

    for (const [type, queue] of this.queues.entries()) {
      const processing = this.processing.get(type) || new Set();
      
      stats.queues[type] = {
        total: queue.length,
        pending: queue.filter(j => j.status === JobStatus.PENDING).length,
        processing: processing.size,
        completed: queue.filter(j => j.status === JobStatus.COMPLETED).length,
        failed: queue.filter(j => j.status === JobStatus.FAILED).length,
        retrying: queue.filter(j => j.status === JobStatus.RETRYING).length
      };
    }

    return stats;
  }

  /**
   * Clear completed jobs from queue
   */
  clearCompleted(type?: string): number {
    let cleared = 0;

    const types = type ? [type] : Array.from(this.queues.keys());
    
    for (const t of types) {
      const queue = this.queues.get(t);
      if (!queue) continue;

      const before = queue.length;
      const filtered = queue.filter(j => j.status !== JobStatus.COMPLETED);
      
      this.queues.set(t, filtered);
      cleared += before - filtered.length;
    }

    logger.info('Cleared completed jobs', { cleared, type });
    return cleared;
  }

  /**
   * Generate unique job ID
   */
  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Process email job
   */
  async processEmailJob(job: Job): Promise<any> {
    const { emailId, clientId } = job.data;
    
    logger.info('Processing email job', { emailId, clientId });

    // Import email processor
    const { processIncomingEmail } = await import('./emailProcessor.js');
    
    // Process the email
    // This would be the actual processing logic
    return { processed: true, emailId };
  }

  /**
   * Process export job
   */
  async processExportJob(job: Job): Promise<any> {
    const { format, data, options } = job.data;
    
    logger.info('Processing export job', { format });

    // Import export service
    const { exportService } = await import('./exportService.js');
    
    // Process the export
    return exportService.export(data, format, options);
  }

  /**
   * Process webhook job
   */
  async processWebhookJob(job: Job): Promise<any> {
    const { clientId, event, payload } = job.data;
    
    logger.info('Processing webhook job', { clientId, event });

    // Import notification service
    const { notificationService } = await import('./notificationService.js');
    
    // Get client
    const client = await db.clients.findById(clientId);
    if (!client) {
      throw new Error(`Client not found: ${clientId}`);
    }

    // Send webhook
    return notificationService.sendWebhook(client, event, payload);
  }
}

// Create and export singleton instance
export const queueService = new QueueService();

// Register default processors
queueService.registerProcessor('email', queueService.processEmailJob.bind(queueService));
queueService.registerProcessor('export', queueService.processExportJob.bind(queueService));
queueService.registerProcessor('webhook', queueService.processWebhookJob.bind(queueService));

export default queueService;