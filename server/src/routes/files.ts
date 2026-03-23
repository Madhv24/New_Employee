import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { DAO, db } from '../db.js';
import { requireAuth, requireRole } from '../utils/auth.js';
import { z } from 'zod';

export const router = Router();

const uploadDir = path.join(process.cwd(), 'server', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  }
});

const upload = multer({ storage });

// Upload file for a task (admin or employee)
router.post('/:taskId', requireAuth, upload.single('file'), (req: any, res) => {
  const taskId = Number(req.params.taskId);
  // Support external URL payload (Supabase) in absence of multipart file
  const body = req.body || {};
  if (!req.file && !body.externalUrl) return res.status(400).json({ error: 'No file provided' });
  // If employee, ensure assigned
  if (req.user.role === 'employee') {
    const assigned = DAO.isAssigned(taskId, req.user.id);
    if (!assigned) return res.status(403).json({ error: 'Not assigned' });
  }
  if (req.file) {
    DAO.insertFile({
      task_id: taskId,
      uploaded_by: req.user.id,
      uploaded_by_role: req.user.role,
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      file_path: req.file.filename
    });
  } else {
    DAO.insertFile({
      task_id: taskId,
      uploaded_by: req.user.id,
      uploaded_by_role: req.user.role,
      original_name: body.originalName || 'file',
      mime_type: body.mimeType || 'application/octet-stream',
      file_path: body.externalUrl,
      is_external: true
    } as any);
  }
  res.json({ ok: true });
});

// List files for a task
router.get('/:taskId', requireAuth, (req: any, res) => {
  const taskId = Number(req.params.taskId);
  if (req.user.role === 'employee') {
    const assigned = DAO.isAssigned(taskId, req.user.id);
    if (!assigned) return res.status(403).json({ error: 'Not assigned' });
  }
  const files = DAO.filesForTask(taskId).map((f: any) => ({
    ...f,
    uploaded_by_name: db.data.users.find(u => u.id === f.uploaded_by)?.name || null
  }));
  res.json({ files });
});

// Add admin suggestion/feedback to a file record
const suggestSchema = z
  .object({
    message: z.string().trim().optional(),
    status: z.enum(['ok', 'correction']).default('ok'),
    type: z.string().trim().optional()
  })
  .refine((v) => (v.message && v.message.length > 0) || (v.type && v.type.length > 0), {
    message: 'Provide a type or a message'
  });
// Use a non-conflicting path so it doesn't match '/:taskId'
router.post('/action/suggest/:fileId', requireAuth, requireRole('admin'), (req: any, res) => {
  const fileId = Number(req.params.fileId);
  const parsed = suggestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const f = DAO.getFile(fileId) as any;
  if (!f) return res.status(404).json({ error: 'Not found' });
  // store suggestion onto file record
  const resolvedMessage = (parsed.data.message && parsed.data.message.trim().length > 0)
    ? parsed.data.message.trim()
    : (parsed.data.type || '');
  (f as any).suggestion = {
    message: resolvedMessage,
    status: parsed.data.status,
    type: parsed.data.type || null,
    by_admin_id: req.user.id,
    at: new Date().toISOString()
  };
  db.write();
  res.json({ ok: true });
});

// Download a file by id
router.get('/download/:fileId', requireAuth, (req: any, res) => {
  const fileId = Number(req.params.fileId);
  const row = DAO.getFile(fileId) as any;
  if (!row) return res.status(404).json({ error: 'Not found' });
  // Check access: if employee, must be assigned to task
  if (req.user.role === 'employee') {
    const assigned = DAO.isAssigned(row.task_id, req.user.id);
    if (!assigned) return res.status(403).json({ error: 'Forbidden' });
  }
  if (row.is_external) {
    // For external files, redirect to the public URL (Supabase public URL)
    return res.redirect(row.file_path);
  }
  const abs = path.join(uploadDir, row.file_path);
  // Serve inline for previewable types
  const mime = row.mime_type || 'application/octet-stream';
  res.setHeader('Content-Type', mime);
  const inlineTypes = ['application/pdf', 'image/', 'text/'];
  if (inlineTypes.some((t) => mime.startsWith(t))) {
    res.setHeader('Content-Disposition', `inline; filename="${row.original_name}"`);
  } else {
    res.setHeader('Content-Disposition', `attachment; filename="${row.original_name}"`);
  }
  return res.sendFile(abs);
});


