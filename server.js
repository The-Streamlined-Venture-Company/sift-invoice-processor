import express from 'express';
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

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const isDevelopment = process.env.NODE_ENV !== 'production';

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
    origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:5176', 'http://localhost:5177'],
    credentials: true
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

// Health check endpoints
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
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

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  if (isDevelopment) {
    console.log(`📱 API: http://localhost:${PORT}`);
    console.log(`🌐 Frontend: http://localhost:5174`);
  } else {
    console.log(`🌐 App: http://localhost:${PORT}`);
  }
});