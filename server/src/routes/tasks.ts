import { Router } from 'express';
import { DAO, db } from '../db.js';
import { requireAuth, requireRole } from '../utils/auth.js';
import { z } from 'zod';

export const router = Router();

// Create task (admin)
const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.enum(['Low', 'Medium', 'High']),
  dueDate: z.string().optional(),
  assigneeIds: z
    .array(z.union([z.number().int(), z.string().regex(/^\d+$/).transform((v) => Number(v))]))
    .optional(),
  teamId: z.union([z.number().int(), z.string().regex(/^\d+$/).transform((v) => Number(v))]).optional()
});

router.post('/', requireAuth, requireRole('admin'), (req: any, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { title, description, priority, dueDate, assigneeIds, teamId } = parsed.data as any;
  const due = !dueDate || String(dueDate).trim() === '' ? null : dueDate;
  const ids: number[] = (assigneeIds || []).map((n: any) => Number(n)).filter((n: any) => Number.isFinite(n));
  const taskId = DAO.insertTask({ title, description: description ?? null, priority, due_date: due, created_by: req.user.id, team_id: teamId ?? null, status: 'Pending' });
  if (ids.length) DAO.addAssignees(taskId, ids);
  res.json({ id: taskId });
});

// List tasks for current user
router.get('/mine', requireAuth, (req: any, res) => {
  const role = req.user.role;
  if (role === 'admin') {
    const tasks = DAO.tasksForAdmin(req.user.id).map(t => ({
      ...t,
      team_name: t.team_id ? db.data.teams.find(tm => tm.id === t.team_id)?.name || null : null,
      created_by_name: db.data.users.find(u => u.id === t.created_by)?.name || 'Unknown Admin'
    }));
    return res.json({ tasks });
  } else {
    const tasks = DAO.tasksForEmployee(req.user.id).map(t => ({
      ...t,
      team_name: t.team_id ? db.data.teams.find(tm => tm.id === t.team_id)?.name || null : null,
      created_by_name: db.data.users.find(u => u.id === t.created_by)?.name || 'Unknown Admin'
    }));
    return res.json({ tasks });
  }
});

// Update task status (employee)
const statusSchema = z.object({ status: z.enum(['Pending', 'In Progress', 'Completed', 'Failed']) });
router.patch('/:id/status', requireAuth, (req: any, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const taskId = Number(req.params.id);
  // Prevent any modifications if task ended
  const existing = db.data.tasks.find(t=>t.id===taskId);
  if (existing?.ended_at) return res.status(403).json({ error: 'Task has ended' });
  // Ensure employee is assignee or admin
  if (req.user.role === 'employee') {
    const assigned = DAO.isAssigned(taskId, req.user.id);
    if (!assigned) return res.status(403).json({ error: 'Not assigned' });
  }
  DAO.setTaskStatus(taskId, parsed.data.status);
  res.json({ ok: true });
});

// Stats for admin dashboard
router.get('/stats', requireAuth, requireRole('admin'), (req: any, res) => {
  res.json(DAO.stats(req.user.id));
});

// Stats for employee dashboard
router.get('/stats/employee', requireAuth, requireRole('employee'), (req: any, res) => {
  res.json(DAO.statsForEmployee(req.user.id));
});

// End a task (admin only)
router.post('/:id/end', requireAuth, requireRole('admin'), (req: any, res) => {
  const taskId = Number(req.params.id);
  const t = db.data.tasks.find(t=>t.id===taskId);
  if (!t) return res.status(404).json({ error: 'Not found' });
  if (t.created_by !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  if (t.ended_at) return res.json({ ok: true });
  DAO.endTask(taskId);
  res.json({ ok: true });
});

router.post('/:id/reopen', requireAuth, requireRole('admin'), (req: any, res) => {
  const taskId = Number(req.params.id);
  const t = db.data.tasks.find(t=>t.id===taskId);
  if (!t) return res.status(404).json({ error: 'Not found' });
  if (t.created_by !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  if (!t.ended_at) return res.json({ ok: true });
  DAO.reopenTask(taskId);
  res.json({ ok: true });
});

// List employees (for assigning)
router.get('/employees', requireAuth, requireRole('admin'), (_req, res) => {
  const users = db.data.users;
  const employees = users
    .filter(u => u.role === 'employee')
    .map(u => ({ id: u.id, name: u.name, position: u.position || null, email: u.email }));
  res.json({ employees });
});

// Teams management
const teamSchema = z.object({ name: z.string().min(2), memberIds: z.array(z.number().int()).min(1) });
router.post('/teams', requireAuth, requireRole('admin'), (req: any, res) => {
  const parsed = teamSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const id = DAO.createTeam(parsed.data.name, parsed.data.memberIds, req.user.id);
  res.json({ id });
});

router.get('/teams', requireAuth, requireRole('admin'), (req: any, res) => {
  res.json({ teams: DAO.listTeams(req.user.id) });
});


