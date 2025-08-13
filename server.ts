import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import webhookRoutes from './src/api/webhook.js';
import clientRoutes from './src/api/clients.js';
import authRoutes from './src/api/auth.js';
import emailRoutes from './src/api/emails.js';
import invoiceRoutes from './src/api/invoices.js';
import settingsRoutes from './src/api/settings.js';
import logsRoutes from './src/api/logs.js';
import exportRoutes from './src/api/export.js';
import healthRoutes from './src/api/health.js';
import { startDevPolling } from './src/services/devPollingService.js';
import fetch from 'node-fetch';

dotenv.config();

// Define global logger
const logger = console;
(global as any).logger = logger;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app: Express = express();
const PORT: string | number = process.env.PORT || 3001;
const isDevelopment: boolean = process.env.NODE_ENV !== 'production';

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests from this IP, please try again later.'
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for development, configure for production
}));

// CORS only needed in development when Vite runs on different port
if (isDevelopment) {
  app.use(cors({
    origin: function(origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
      // Allow requests with no origin (like mobile apps or Postman)
      if (!origin) return callback(null, true);
      
      // Allow localhost ports and file:// protocol
      const allowedOrigins = [
        'http://localhost:5173',
        'http://localhost:5174', 
        'http://localhost:5175',
        'http://localhost:5176',
        'http://localhost:5177',
        'file://',
        'null' // For file:// protocol in some browsers
      ];
      
      if (allowedOrigins.includes(origin) || 
          origin.startsWith('http://localhost:') || 
          origin === 'null') {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-client-email']
  }));
}

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.use('/webhook', webhookRoutes);
app.use('/api/auth', limiter, authRoutes);
app.use('/api/clients', limiter, clientRoutes);
app.use('/api/emails', emailRoutes); // No rate limit for emails endpoint during development
app.use('/api/invoices', invoiceRoutes); // Invoice-centric API
app.use('/api/settings', settingsRoutes); // Settings management
app.use('/api/logs', logsRoutes); // Processing logs
app.use('/api/export', exportRoutes); // Export functionality
app.use('/api/health', healthRoutes); // Comprehensive health checks

// Legacy health check endpoints (kept for backward compatibility)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// In production, serve the React app
if (!isDevelopment) {
  // Serve static files from the React app
  app.use(express.static(join(__dirname, 'dist')));

  // Handle React routing, return all requests to React app
  app.get('*', (req, res) => {
    res.sendFile(join(__dirname, 'dist', 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal server error',
      status: err.status || 500
    }
  });
});

app.listen(PORT, async () => {
  logger.info(`🚀 Server running on port ${PORT}`);
  if (isDevelopment) {
    logger.info(`📱 API: http://localhost:${PORT}`);
    logger.info(`🌐 Frontend: http://localhost:5174`);
    
    // Start dev polling service automatically in development
    // This will check webhooks first, only poll if webhooks are not working
    const webhookActive = await checkWebhookHealth();
    if (!webhookActive) {
      logger.info('⚠️  Webhook not active, starting development polling...');
      await startDevPolling();
    } else {
      logger.info('✅ Webhook is active, polling disabled');
    }
  } else {
    logger.info(`🌐 App: http://localhost:${PORT}`);
    logger.info('🔒 Production mode - using webhooks only');
  }
});

// Helper function to check if webhook is working
async function checkWebhookHealth() {
  if (process.env.NODE_ENV === 'production') {
    return true; // Always assume webhooks work in production
  }
  
  try {
    // Check if we have a valid ngrok tunnel or production webhook
    const webhookUrl = process.env.WEBHOOK_URL;
    if (!webhookUrl || webhookUrl.includes('localhost')) {
      return false; // Local URLs won't work for webhooks
    }
    
    // Try to ping the webhook endpoint
    const response = await fetch(webhookUrl, { 
      method: 'GET',
      timeout: 5000 
    }).catch(() => null);
    
    return response && response.ok;
  } catch {
    return false;
  }
}