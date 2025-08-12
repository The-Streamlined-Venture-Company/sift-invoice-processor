import express from 'express';
import bcrypt from 'bcryptjs';
import { supabase } from '../utils/supabaseServer.js';
import { generateToken } from '../middleware/auth.js';

const router = express.Router();

// Simple login - for now just email-based
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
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
      
      const token = generateToken(newClient);
      return res.json({ 
        success: true, 
        token,
        user: {
          id: newClient.id,
          email: newClient.email,
          company_name: newClient.company_name
        }
      });
    }
    
    // For existing client, generate token
    const token = generateToken(client);
    
    res.json({ 
      success: true, 
      token,
      user: {
        id: client.id,
        email: client.email,
        company_name: client.company_name
      }
    });
    
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
router.get('/me', async (req, res) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    // Import verifyToken
    const { verifyToken } = await import('../middleware/auth.js');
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
    
    res.json({
      id: client.id,
      email: client.email,
      company_name: client.company_name
    });
    
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

export default router;