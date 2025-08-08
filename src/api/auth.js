import express from 'express';
import { supabase } from '../utils/supabaseServer.js';

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const { data: clientData } = await supabase
      .from('clients')
      .select('*')
      .eq('email', email)
      .single();

    res.json({
      user: data.user,
      session: data.session,
      client: clientData
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, companyName } = req.body;

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, companyName },
        emailRedirectTo: 'http://localhost:5174/dashboard'
      }
    });

    if (authError) {
      console.error('Supabase auth error:', authError);
      throw authError;
    }

    const agentmailInbox = `sift-${Date.now()}`;
    
    const { data: clientData, error: clientError } = await supabase
      .from('clients')
      .insert({
        id: authData.user.id,
        email,
        name,
        agentmail_inbox: agentmailInbox,
        ai_settings: {
          model: 'gpt-4-turbo-preview',
          temperature: 0.3,
          extractionMode: 'automatic'
        },
        sheet_settings: {
          autoCreateSheets: true,
          dateFormat: 'MM/DD/YYYY',
          currency: 'USD'
        }
      })
      .select()
      .single();

    if (clientError) throw clientError;

    res.status(201).json({
      user: authData.user,
      client: clientData,
      message: 'Registration successful. Please check your email to verify your account.'
    });
  } catch (error) {
    console.error('Registration error:', error);
    // Return the actual error message from Supabase for better debugging
    const errorMessage = error.message || error.msg || 'Registration failed';
    res.status(400).json({ 
      error: errorMessage,
      details: error.status ? `Supabase error: ${error.status}` : undefined
    });
  }
});

router.post('/logout', async (req, res) => {
  try {
    const { error } = await supabase.auth.signOut();
    
    if (error) throw error;

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

router.get('/session', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({ error: 'No authorization header' });
    }

    const token = authHeader.replace('Bearer ', '');
    
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error) throw error;

    const { data: clientData } = await supabase
      .from('clients')
      .select('*')
      .eq('id', user.id)
      .single();

    res.json({
      user,
      client: clientData
    });
  } catch (error) {
    console.error('Session error:', error);
    res.status(401).json({ error: 'Invalid session' });
  }
});

export default router;