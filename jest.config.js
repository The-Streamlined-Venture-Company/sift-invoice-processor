/** @type {import('jest').Config} */
export default {
  // Use different presets for different file types
  projects: [
    {
      // Frontend tests (React components)
      displayName: 'frontend',
      testEnvironment: 'jsdom',
      testMatch: [
        '<rootDir>/src/**/*.test.{ts,tsx}',
        '<rootDir>/src/**/*.spec.{ts,tsx}'
      ],
      testPathIgnorePatterns: [
        '/node_modules/',
        '/src/api/',
        '/src/services/',
        '/src/middleware/'
      ],
      preset: 'ts-jest',
      setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
      moduleNameMapper: {
        '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
        '^@/(.*)$': '<rootDir>/src/$1'
      },
      transform: {
        '^.+\\.tsx?$': ['ts-jest', {
          tsconfig: {
            jsx: 'react-jsx'
          }
        }]
      }
    },
    {
      // Backend tests (services, API routes)
      displayName: 'backend',
      testEnvironment: 'node',
      testMatch: [
        '<rootDir>/src/api/**/*.test.{js,ts}',
        '<rootDir>/src/services/**/*.test.{js,ts}',
        '<rootDir>/src/middleware/**/*.test.{js,ts}',
        '<rootDir>/src/utils/**/*.test.{js,ts}'
      ],
      preset: 'ts-jest',
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1'
      },
      transform: {
        '^.+\\.tsx?$': 'ts-jest',
        '^.+\\.jsx?$': 'babel-jest'
      },
      transformIgnorePatterns: [
        'node_modules/(?!(node-fetch)/)'
      ],
      extensionsToTreatAsEsm: ['.ts']
    }
  ],
  
  // Global settings
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/main.tsx',
    '!src/vite-env.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!src/**/*.test.{js,jsx,ts,tsx}',
    '!src/**/*.spec.{js,jsx,ts,tsx}'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  
  // Performance
  maxWorkers: '50%',
  
  // Verbose output for debugging
  verbose: true
};