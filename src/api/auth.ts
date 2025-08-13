import express, { Request, Response } from 'express';
// import bcrypt from 'bcryptjs'; // Not used in current implementation
import { supabase } from '../utils/supabaseServer.js';
import { generateToken, verifyToken } from '../middleware/auth.js';
import { Client, User, AuthResponse } from '../types/index.js';

const router = express.Router();

interface LoginRequest extends Request {
  body: {
    email: string;
    password?: string;
  };
}

interface AuthenticatedRequest extends Request {
  headers: {
    authorization?: string;
  };
}

// Simple login - for now just email-based
router.post('/login', async (req: LoginRequest, res: Response) => {
  try {
    const { email } = req.body; // password not used in current simple auth
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    
    // Get client by email
    const { data: client, error } = await supabase
      .from('clients')
      .select('*')
      .eq('email', email.toLowerCase())
      .single();
    
    if (error || !client) {
      // Create new client if doesn't exist
      const { data: newClient, error: createError } = await supabase
        .from('clients')
        .insert({
          email: email.toLowerCase(),
          company_name: email.split('@')[1] || 'Default Company'
        })
        .select()
        .single();
      
      if (createError) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      const token = generateToken(newClient as Client);
      const response: AuthResponse = {
        user: {
          id: newClient.id,
          email: newClient.email,
          client_id: newClient.id
        },
        token,
        client: newClient as Client
      };
      
      return res.json({ 
        success: true, 
        ...response
      });
    }
    
    // For existing client, generate token
    const token = generateToken(client as Client);
    const response: AuthResponse = {
      user: {
        id: client.id,
        email: client.email,
        client_id: client.id
      },
      token,
      client: client as Client
    };
    
    res.json({ 
      success: true, 
      ...response
    });
    
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
router.get('/me', async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const decoded = verifyToken(token);
    
    if (!decoded) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    
    // Get client from database
    const { data: client, error } = await supabase
      .from('clients')
      .select('*')
      .eq('id', decoded.client_id)
      .single();
    
    if (error || !client) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    const user: User = {
      id: client.id,
      email: client.email,
      client_id: client.id
    };
    
    res.json(user);
    
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

export default router;