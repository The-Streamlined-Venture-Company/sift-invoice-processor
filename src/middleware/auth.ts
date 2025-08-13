import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { Client, User } from '../types/index.js';

// Use environment variable for secret in production
const JWT_SECRET = process.env.JWT_SECRET || 'sift-secret-key-change-in-production';

interface JWTPayload {
  client_id: string;
  email: string;
  company_name: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: Client | User;
  clientId?: string;
}

// Generate JWT token for a client
export const generateToken = (client: Client): string => {
  return jwt.sign(
    { 
      client_id: client.id,
      email: client.email,
      company_name: client.company_name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Verify JWT token
export const verifyToken = (token: string): JWTPayload | null => {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    return null;
  }
};

// Main authentication middleware
export const authenticateUser = async (
  req: AuthenticatedRequest, 
  res: Response, 
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.status(401).json({ error: 'No authorization token provided' });
      return;
    }

    const token = authHeader.replace('Bearer ', '');

    // First try JWT verification
    const decoded = verifyToken(token);
    
    if (decoded) {
      // Get client from database
      const { data: client, error } = await supabase
        .from('clients')
        .select('*')
        .eq('id', decoded.client_id)
        .single();
      
      if (!error && client) {
        req.user = client as Client;
        req.clientId = client.id;
        return next();
      }
    }

    // Fallback to Supabase auth if JWT fails
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    // Find client by email
    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .eq('email', user.email)
      .single();
    
    if (client) {
      req.user = client as Client;
      req.clientId = client.id;
    } else {
      req.user = user as User;
      req.clientId = undefined;
    }
    
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Authentication failed' });
  }
};