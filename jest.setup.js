// Jest setup file for React Testing Library
import '@testing-library/jest-dom';

// Mock environment variables for tests
process.env.VITE_SUPABASE_URL = 'https://test.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
process.env.MISTRAL_API_KEY = 'test-mistral-key';
process.env.AGENTMAIL_API_KEY = 'test-agentmail-key';
process.env.AGENTMAIL_WEBHOOK_SECRET = 'test-webhook-secret';

// Mock fetch for tests
global.fetch = jest.fn();

// Mock console methods to reduce noise in tests
const originalError = console.error;
const originalWarn = console.warn;

beforeAll(() => {
  console.error = jest.fn((...args) => {
    // Only show actual errors, not React warnings
    if (!args[0]?.includes?.('Warning:')) {
      originalError(...args);
    }
  });
  
  console.warn = jest.fn((...args) => {
    // Filter out specific warnings we don't care about in tests
    if (!args[0]?.includes?.('ReactDOM.render')) {
      originalWarn(...args);
    }
  });
});

afterAll(() => {
  console.error = originalError;
  console.warn = originalWarn;
});

// Reset mocks after each test
afterEach(() => {
  jest.clearAllMocks();
});