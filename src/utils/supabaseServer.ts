import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

// Define logger
const logger = (global as any).logger || console;

const supabaseUrl = process.env.SUPABASE_URL || 'https://aezscqqitpruxopmzepb.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;

// Mock mode for testing without real Supabase keys
const USE_MOCK = !supabaseServiceKey || supabaseServiceKey === 'your_service_key_here';

interface MockSupabaseClient {
  auth: {
    signUp: (params: { email: string; password: string; options?: any }) => Promise<any>;
    signInWithPassword: (params: { email: string; password: string }) => Promise<any>;
    signOut: () => Promise<{ error: null }>;
    getUser: (token: string) => Promise<any>;
  };
  from: (table: string) => any;
}

let supabase: SupabaseClient | MockSupabaseClient;

if (USE_MOCK) {
  logger.info('⚠️  Running in mock mode - Supabase keys not configured');
  
  // Create a mock Supabase client for testing
  supabase = {
    auth: {
      signUp: async ({ email, options }: { email: string; password: string; options?: any }) => {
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
      signInWithPassword: async ({ email }: { email: string; password: string }) => {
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
      getUser: async (_token: string) => {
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
    from: (_table: string) => ({
      select: (_columns?: string) => ({
        eq: (_column: string, _value: any) => ({
          single: async () => ({
            data: {
              id: 'mock-client-123',
              email: 'test@example.com',
              name: 'Test User',
              agentmail_inbox: 'sift-mock'
            },
            error: null
          }),
          limit: (_count: number) => ({
            data: [],
            error: null
          })
        }),
        not: (_column: string, _operator: string, _value: any) => ({
          order: (_column: string, _options?: any) => ({
            data: [],
            error: null
          })
        }),
        order: (_column: string, _options?: any) => ({
          data: [],
          error: null
        })
      }),
      insert: (data: any) => ({
        select: (_columns?: string) => ({
          single: async () => ({
            data: { ...data, id: 'mock-id-' + Date.now() },
            error: null
          })
        })
      }),
      update: (data: any) => ({
        eq: (_column: string, _value: any) => ({
          select: async () => ({
            data: [data],
            error: null
          })
        })
      }),
      delete: () => ({
        eq: (_column: string, _value: any) => ({
          data: [],
          error: null
        })
      })
    })
  } as MockSupabaseClient;
} else {
  // Use real Supabase client
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing required Supabase configuration. Please check your environment variables.');
  }
  
  supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
  
  logger.info('✅ Connected to Supabase');
}

export { supabase };
export type { SupabaseClient };