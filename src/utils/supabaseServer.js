import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || 'https://aezscqqitpruxopmzepb.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;

// Mock mode for testing without real Supabase keys
const USE_MOCK = !supabaseServiceKey || supabaseServiceKey === 'your_service_key_here';

let supabase;

if (USE_MOCK) {
  console.log('⚠️  Running in mock mode - Supabase keys not configured');
  
  // Create a mock Supabase client for testing
  supabase = {
    auth: {
      signUp: async ({ email, password, options }) => {
        return {
          data: {
            user: {
              id: 'mock-user-' + Date.now(),
              email,
              user_metadata: options?.data || {}
            },
            session: {
              access_token: 'mock-token-' + Date.now(),
              refresh_token: 'mock-refresh-' + Date.now()
            }
          },
          error: null
        };
      },
      signInWithPassword: async ({ email, password }) => {
        return {
          data: {
            user: {
              id: 'mock-user-123',
              email
            },
            session: {
              access_token: 'mock-token-' + Date.now(),
              refresh_token: 'mock-refresh-' + Date.now()
            }
          },
          error: null
        };
      },
      signOut: async () => ({ error: null }),
      getUser: async (token) => {
        return {
          data: {
            user: {
              id: 'mock-user-123',
              email: 'test@example.com'
            }
          },
          error: null
        };
      }
    },
    from: (table) => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: {
              id: 'mock-client-123',
              email: 'test@example.com',
              name: 'Test User',
              agentmail_inbox: 'sift-mock'
            },
            error: null
          })
        })
      }),
      insert: (data) => ({
        select: () => ({
          single: async () => ({
            data: {
              ...data,
              id: data.id || 'mock-' + Date.now()
            },
            error: null
          })
        })
      }),
      update: (data) => ({
        eq: () => ({
          data: data,
          error: null
        })
      })
    })
  };
} else {
  // Use real Supabase client
  supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

export { supabase };