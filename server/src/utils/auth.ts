import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';

export type JwtUser = { id: number; role: 'admin' | 'employee'; name: string };

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

export function signToken(user: JwtUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
}

export function requireAuth(
  req: Request & { user?: JwtUser },
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'Missing token' });
  const token = header.replace('Bearer ', '');
  try {
    const payload = jwt.verify(token, JWT_SECRET) as JwtUser;
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

export function requireRole(role: 'admin' | 'employee') {
  return function (
    req: Request & { user?: JwtUser },
    res: Response,
    next: NextFunction
  ) {
    if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
    if (req.user.role !== role) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}


