import { Request, Response, NextFunction } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function cleanValue(val: any, depth = 0): any {
  if (depth > 10) return val;
  if (typeof val === 'string') {
    return val
      .replace(/\0/g, '')
      .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '');
  }
  if (Array.isArray(val)) {
    return val.map((item) => cleanValue(item, depth + 1));
  }
  if (val && typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = cleanValue(v, depth + 1);
    }
    return out;
  }
  return val;
}

/**
 * Protects against prototype pollution, null-byte injection, and inline script tags.
 */
export function sanitizeInputMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    req.body = cleanValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (FORBIDDEN_KEYS.has(k)) {
        delete (req.query as any)[k];
      } else {
        (req.query as any)[k] = cleanValue(v);
      }
    }
  }
  next();
}
