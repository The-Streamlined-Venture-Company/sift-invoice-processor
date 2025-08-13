/**
 * Logger wrapper for JavaScript files
 * Re-exports the TypeScript logger module
 */

// Use global logger if available, otherwise use console
export const logger = global.logger || console;

// Re-export the logger as default export too
export default logger;