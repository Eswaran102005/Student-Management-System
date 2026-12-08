import { Request, Response, NextFunction } from 'express';

/**
 * Recursively strips dangerous MongoDB operators ($ prefix and . path notation)
 * from input payloads to prevent NoSQL injection attacks.
 */
function sanitizeInput(data: any): any {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(sanitizeInput);
  }

  if (typeof data === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      // Disallow MongoDB operators like $gt, $where, $ne, $regex and dot-notation paths
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeInput(value);
    }
    return clean;
  }

  return data;
}

export function noSqlSanitizer(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeInput(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeInput(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeInput(req.params);
  }
  next();
}

export default noSqlSanitizer;

