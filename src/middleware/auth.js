import jwt from 'jsonwebtoken';
import { supabase } from '../utils/supabaseServer.js';

// Use environment variable for secret in production
const JWT_SECRET = process.env.JWT_SECRET || 'sift-secret-key-change-in-production';

// Generate JWT token for a client
export const generateToken = (client) => {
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
export const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
};

// Main authentication middleware
export const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ error: 'No authorization token provided' });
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
        req.user = client;
        req.clientId = client.id;
        return next();
      }
    }

    // Fallback to Supabase auth if JWT fails
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    // Find client by email
    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .eq('email', user.email)
      .single();
    
    if (client) {
      req.user = client;
      req.clientId = client.id;
    } else {
      req.user = user;
      req.clientId = null;
    }
    
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Authentication failed' });
  }
};