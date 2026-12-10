/**
 * Centralized error handling utility
 */

import log from './log';
import type { CreateAlertFunction } from '../types';

export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public userMessage?: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/**
 * Extract a user-readable message from anything thrown.
 * Tauri command errors arrive as plain strings, so those are passed through as-is.
 */
export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
  if (error instanceof AppError) return error.userMessage || error.message;
  if (error instanceof Error) return error.message || fallback;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}

/**
 * Handle errors consistently across the application
 */
export function handleError(
  error: unknown,
  context: string,
  createAlert?: CreateAlertFunction
): void {
  log.error(`[${context}]`, error);

  createAlert?.(getErrorMessage(error), 'error');
}

/**
 * Wrap async functions with error handling
 */
export function withErrorHandler<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  context: string,
  createAlert?: CreateAlertFunction
): T {
  return (async (...args: Parameters<T>) => {
    try {
      return await fn(...args);
    } catch (error) {
      handleError(error, context, createAlert);
      throw error;
    }
  }) as T;
}
