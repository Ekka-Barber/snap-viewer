// Simple logger utility that can be toggled on/off
// Set VITE_DEBUG_LOGS=true in .env to enable debug logging

const DEBUG_MODE = import.meta.env.VITE_DEBUG_LOGS === 'true';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface Logger {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

const createLogger = (): Logger => {
  const log = (level: LogLevel, ...args: unknown[]) => {
    if (!DEBUG_MODE && level === 'debug') return;

    const method = level === 'debug' ? 'log' : level;
    console[method](`[${level.toUpperCase()}]`, ...args);
  };

  return {
    debug: (...args: unknown[]) => log('debug', ...args),
    info: (...args: unknown[]) => log('info', ...args),
    warn: (...args: unknown[]) => log('warn', ...args),
    error: (...args: unknown[]) => log('error', ...args),
  };
};

export const logger = createLogger();