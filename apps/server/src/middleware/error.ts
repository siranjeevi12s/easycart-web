import { Request, Response, NextFunction } from 'express';

export const notFound = (_req: Request, res: Response) => {
  res.status(404).json({ message: 'Route not found' });
};

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return _next(err);
  if (err.code === 11000) return res.status(409).json({ message: 'Record already exists' });
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid request data' });
  }
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status <= 599 ? err.status : 500;
  if (status >= 500) console.error('Request failed', status);
  const messages: Record<number, string> = {
    400: 'Invalid request', 401: 'Authentication required', 403: 'Access denied',
    404: 'Not found', 413: 'Request too large', 415: 'Unsupported request format',
    429: 'Too many requests', 503: 'Service temporarily unavailable',
  };
  res.status(status).json({ message: messages[status] || (status >= 500 ? 'Internal Server Error' : 'Request failed') });
};
