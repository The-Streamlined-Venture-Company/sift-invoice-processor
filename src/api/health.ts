/**
 * Health Check API
 * Provides health status for all services
 */

import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { Mistral } from '@mistralai/mistralai';
import { logger } from '../services/logger.js';
import { getConfig } from '../config/config.service.js';

const config = getConfig();

const router = Router();

interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  latency?: number;
  message?: string;
  lastCheck?: Date;
}

interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: Date;
  uptime: number;
  services: ServiceHealth[];
  version: string;
  environment: string;
}

/**
 * Check database health
 */
async function checkDatabase(): Promise<ServiceHealth> {
  const startTime = Date.now();
  
  try {
    const supabase = createClient(
      config.database.url,
      config.database.serviceKey
    );
    
    // Simple query to test connection
    const { error } = await supabase
      .from('invoices')
      .select('id')
      .limit(1);
    
    const latency = Date.now() - startTime;
    
    if (error) {
      throw error;
    }
    
    return {
      name: 'database',
      status: latency < 1000 ? 'healthy' : 'degraded',
      latency,
      message: 'Supabase connection active',
      lastCheck: new Date()
    };
  } catch (error) {
    logger.error('Database health check failed', error);
    
    return {
      name: 'database',
      status: 'unhealthy',
      latency: Date.now() - startTime,
      message: error instanceof Error ? error.message : 'Database connection failed',
      lastCheck: new Date()
    };
  }
}

/**
 * Check AI service health
 */
async function checkAIService(): Promise<ServiceHealth> {
  const startTime = Date.now();
  
  try {
    const client = new Mistral({ apiKey: config.mistral.apiKey });
    
    // Simple model list to test API connection
    const models = await client.models.list();
    
    const latency = Date.now() - startTime;
    
    if (!models.data || models.data.length === 0) {
      throw new Error('No AI models available');
    }
    
    return {
      name: 'ai-service',
      status: latency < 2000 ? 'healthy' : 'degraded',
      latency,
      message: `Mistral AI available (${models.data.length} models)`,
      lastCheck: new Date()
    };
  } catch (error) {
    logger.error('AI service health check failed', error);
    
    return {
      name: 'ai-service',
      status: 'unhealthy',
      latency: Date.now() - startTime,
      message: error instanceof Error ? error.message : 'AI service unavailable',
      lastCheck: new Date()
    };
  }
}

/**
 * Check email service health
 */
async function checkEmailService(): Promise<ServiceHealth> {
  const startTime = Date.now();
  
  try {
    if (!config.email?.agentmailApiKey) {
      throw new Error('AgentMail not configured');
    }
    
    // Check webhook configuration
    const response = await fetch('https://api.agentmail.to/webhooks', {
      headers: {
        'Authorization': `Bearer ${config.email.agentmailApiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    const latency = Date.now() - startTime;
    
    if (!response.ok) {
      throw new Error(`AgentMail API returned ${response.status}`);
    }
    
    return {
      name: 'email-service',
      status: latency < 3000 ? 'healthy' : 'degraded',
      latency,
      message: 'AgentMail webhook configured',
      lastCheck: new Date()
    };
  } catch (error) {
    logger.error('Email service health check failed', error);
    
    return {
      name: 'email-service',
      status: 'unhealthy',
      latency: Date.now() - startTime,
      message: error instanceof Error ? error.message : 'Email service unavailable',
      lastCheck: new Date()
    };
  }
}

/**
 * Check file storage health
 */
async function checkFileStorage(): Promise<ServiceHealth> {
  const startTime = Date.now();
  
  try {
    const supabase = createClient(
      config.database.url,
      config.database.serviceKey
    );
    
    // List buckets to test storage connection
    const { data: buckets, error } = await supabase.storage.listBuckets();
    
    const latency = Date.now() - startTime;
    
    if (error) {
      throw error;
    }
    
    return {
      name: 'file-storage',
      status: latency < 1000 ? 'healthy' : 'degraded',
      latency,
      message: `Storage available (${buckets?.length || 0} buckets)`,
      lastCheck: new Date()
    };
  } catch (error) {
    logger.error('File storage health check failed', error);
    
    return {
      name: 'file-storage',
      status: 'unhealthy',
      latency: Date.now() - startTime,
      message: error instanceof Error ? error.message : 'Storage unavailable',
      lastCheck: new Date()
    };
  }
}

/**
 * Check memory usage
 */
function checkMemoryUsage(): ServiceHealth {
  const usage = process.memoryUsage();
  const heapUsedMB = Math.round(usage.heapUsed / 1024 / 1024);
  const heapTotalMB = Math.round(usage.heapTotal / 1024 / 1024);
  const percentage = Math.round((usage.heapUsed / usage.heapTotal) * 100);
  
  let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
  if (percentage > 90) {
    status = 'unhealthy';
  } else if (percentage > 70) {
    status = 'degraded';
  }
  
  return {
    name: 'memory',
    status,
    message: `${heapUsedMB}MB / ${heapTotalMB}MB (${percentage}%)`,
    lastCheck: new Date()
  };
}

/**
 * Main health check endpoint
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    // Run all health checks in parallel
    const [database, aiService, emailService, fileStorage] = await Promise.all([
      checkDatabase(),
      checkAIService(),
      checkEmailService(),
      checkFileStorage()
    ]);
    
    const memory = checkMemoryUsage();
    
    const services = [database, aiService, emailService, fileStorage, memory];
    
    // Determine overall system status
    const unhealthyCount = services.filter(s => s.status === 'unhealthy').length;
    const degradedCount = services.filter(s => s.status === 'degraded').length;
    
    let systemStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (unhealthyCount > 0) {
      systemStatus = 'unhealthy';
    } else if (degradedCount > 0) {
      systemStatus = 'degraded';
    }
    
    const health: SystemHealth = {
      status: systemStatus,
      timestamp: new Date(),
      uptime: process.uptime(),
      services,
      version: process.env.npm_package_version || '3.0.0',
      environment: process.env.NODE_ENV || 'development'
    };
    
    // Set appropriate status code
    const statusCode = systemStatus === 'healthy' ? 200 : 
                       systemStatus === 'degraded' ? 200 : 503;
    
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed', error);
    
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date(),
      uptime: process.uptime(),
      services: [],
      version: process.env.npm_package_version || '3.0.0',
      environment: process.env.NODE_ENV || 'development',
      error: error instanceof Error ? error.message : 'Health check failed'
    });
  }
});

/**
 * Liveness probe - simple check that server is running
 */
router.get('/live', (req: Request, res: Response) => {
  res.status(200).json({ status: 'alive', timestamp: new Date() });
});

/**
 * Readiness probe - check if server is ready to handle requests
 */
router.get('/ready', async (req: Request, res: Response) => {
  try {
    // Quick database check
    const dbHealth = await checkDatabase();
    
    if (dbHealth.status === 'unhealthy') {
      res.status(503).json({ 
        status: 'not_ready', 
        reason: 'Database unavailable',
        timestamp: new Date() 
      });
    } else {
      res.status(200).json({ 
        status: 'ready',
        timestamp: new Date() 
      });
    }
  } catch (error) {
    res.status(503).json({ 
      status: 'not_ready',
      error: error instanceof Error ? error.message : 'Readiness check failed',
      timestamp: new Date() 
    });
  }
});

export default router;