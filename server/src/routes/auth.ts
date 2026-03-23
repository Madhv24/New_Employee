import { Router } from 'express';
import { DAO } from '../db.js';
import bcrypt from 'bcryptjs';
import { signToken } from '../utils/auth.js';
import { z } from 'zod';

export const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['admin', 'employee']),
  position: z.string().optional(),
  department: z.string().optional()
});

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, password, role, position, department } = parsed.data;
  const existing = DAO.getUserByEmail(email);
  if (existing) return res.status(409).json({ error: 'Email already in use' });

  const passwordHash = bcrypt.hashSync(password, 10);
  const id = DAO.insertUser({ name, email, password_hash: passwordHash, role, position: position ?? null, department: department ?? null });

  const user = { id, name, role } as const;
  const token = signToken(user);
  res.json({ token, user });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  role: z.enum(['admin', 'employee']).optional()
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { email, password } = parsed.data;
  const row = DAO.getUserByEmail(email) as any;
  if (!row) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = bcrypt.compareSync(password, row.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const user = { id: row.id, name: row.name, role: row.role } as const;
  const token = signToken(user);
  res.json({ token, user });
});


