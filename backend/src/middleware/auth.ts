import { NextFunction, Request, Response } from 'express';
import { forbidden, unauthorized } from '../errors';
import { AuthService } from '../services/authService';
import { PublicUser } from '../types';

declare module 'express-serve-static-core' {
  interface Request { user?: PublicUser }
}

export const authenticate = (auth: AuthService) => (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();
  req.user = auth.authenticate(token);
  next();
};

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== 'admin') throw forbidden('Admin access required');
  next();
};
