import { JSONFileSyncPreset } from 'lowdb/node';
import path from 'path';
import fs from 'fs';
import { nanoid } from 'nanoid';

const dbPath = path.join(process.cwd(), 'server', 'data.json');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

type Role = 'admin' | 'employee';
export type User = { id: number; name: string; email: string; password_hash: string; role: Role; position?: string | null; department?: string | null };
export type Team = { id: number; name: string; owner_id?: number | null };
export type Task = { id: number; title: string; description?: string | null; priority: 'Low'|'Medium'|'High'; due_date?: string | null; created_by: number; status: 'Pending'|'In Progress'|'Completed'|'Failed'; team_id?: number | null; ended_at?: string | null };
export type TaskAssignee = { task_id: number; user_id: number };
export type FileRec = { id: number; task_id: number; uploaded_by: number; uploaded_by_role: Role; original_name: string; mime_type: string; file_path: string; is_external?: boolean; created_at: string };

export const db = JSONFileSyncPreset(dbPath, {
  users: [] as User[],
  teams: [] as Team[],
  team_members: [] as { team_id: number; user_id: number }[],
  task_assignees: [] as TaskAssignee[],
  tasks: [] as Task[],
  files: [] as FileRec[]
});

// Ensure missing collections exist when upgrading existing data files
db.data.users = db.data.users || [];
db.data.teams = db.data.teams || [];
// @ts-expect-error defensive init for existing files without team_members
db.data.team_members = db.data.team_members || [];
db.data.task_assignees = db.data.task_assignees || [];
db.data.tasks = db.data.tasks || [];
db.data.files = db.data.files || [];
db.write();

function nextId(list: { id: number }[]): number {
  return (list.reduce((m, r) => Math.max(m, r.id), 0) || 0) + 1;
}

export const DAO = {
  insertUser(u: Omit<User, 'id'>): number {
    const id = nextId(db.data.users);
    db.data.users.push({ ...u, id });
    db.write();
    return id;
  },
  getUserByEmail(email: string) {
    return db.data.users.find(u => u.email === email);
  },
  insertTask(t: Omit<Task, 'id' | 'status'> & { status?: Task['status'] }): number {
    const id = nextId(db.data.tasks);
    db.data.tasks.push({ ...t, id, status: t.status ?? 'Pending' });
    db.write();
    return id;
  },
  addAssignees(taskId: number, userIds: number[]) {
    for (const uid of userIds) {
      if (!db.data.task_assignees.find(a => a.task_id === taskId && a.user_id === uid)) {
        db.data.task_assignees.push({ task_id: taskId, user_id: uid });
      }
    }
    db.write();
  },
  tasksForAdmin(adminId?: number) {
    const list = adminId ? db.data.tasks.filter(t=>t.created_by===adminId) : db.data.tasks;
    return [...list].sort((a,b)=>b.id-a.id);
  },
  tasksForEmployee(userId: number) {
    const directIds = db.data.task_assignees.filter(a=>a.user_id===userId).map(a=>a.task_id);
    const teamIds = db.data.team_members.filter(m=>m.user_id===userId).map(m=>m.team_id);
    const teamTaskIds = db.data.tasks.filter(t=>t.team_id && teamIds.includes(t.team_id)).map(t=>t.id);
    const ids = new Set<number>([...directIds, ...teamTaskIds]);
    return db.data.tasks.filter(t=>ids.has(t.id)).sort((a,b)=>b.id-a.id);
  },
  setTaskStatus(taskId: number, status: Task['status']) {
    const t = db.data.tasks.find(t=>t.id===taskId); if (t) { t.status = status; db.write(); }
  },
  endTask(taskId: number) {
    const t = db.data.tasks.find(t=>t.id===taskId);
    if (t) { t.ended_at = new Date().toISOString(); db.write(); }
  },
  reopenTask(taskId: number) {
    const t = db.data.tasks.find(t=>t.id===taskId);
    if (t) { t.ended_at = null; db.write(); }
  },
  isAssigned(taskId: number, userId: number) {
    if (db.data.task_assignees.find(a=>a.task_id===taskId && a.user_id===userId)) return true;
    const task = db.data.tasks.find(t=>t.id===taskId);
    if (task?.team_id) {
      return !!db.data.team_members.find(m=>m.team_id===task.team_id && m.user_id===userId);
    }
    return false;
  },
  insertFile(f: Omit<FileRec,'id'|'created_at'> & { created_at?: string }): number {
    const id = nextId(db.data.files);
    db.data.files.push({ ...f, id, created_at: f.created_at ?? new Date().toISOString() });
    db.write();
    return id;
  },
  filesForTask(taskId: number) { return db.data.files.filter(f=>f.task_id===taskId).sort((a,b)=>b.id-a.id); },
  getFile(id: number) { return db.data.files.find(f=>f.id===id); },
  stats(adminId?: number) {
    const list = adminId ? db.data.tasks.filter(t=>t.created_by===adminId) : db.data.tasks;
    const total = list.length;
    const s = { 'Pending':0, 'In Progress':0, 'Completed':0, 'Failed':0 } as Record<Task['status'],number>;
    for (const t of list) s[t.status]++;
    return { total, pending: s['Pending'], inProgress: s['In Progress'], completed: s['Completed'], failed: s['Failed'] };
  },
  statsForEmployee(employeeId: number) {
    // Get tasks assigned to this employee (individual assignments + team assignments)
    const individualTasks = db.data.tasks.filter(t => 
      db.data.task_assignees.some(ta => ta.task_id === t.id && ta.user_id === employeeId)
    );
    
    const teamTasks = db.data.tasks.filter(t => 
      t.team_id && db.data.team_members.some(tm => 
        tm.team_id === t.team_id && tm.user_id === employeeId
      )
    );
    
    const allTasks = [...individualTasks, ...teamTasks];
    const uniqueTasks = allTasks.filter((task, index, self) => 
      index === self.findIndex(t => t.id === task.id)
    );
    
    const total = uniqueTasks.length;
    const s = { 'Pending':0, 'In Progress':0, 'Completed':0, 'Failed':0 } as Record<Task['status'],number>;
    for (const t of uniqueTasks) s[t.status]++;
    return { total, pending: s['Pending'], inProgress: s['In Progress'], completed: s['Completed'], failed: s['Failed'] };
  },
  createTeam(name: string, memberIds: number[], ownerId: number): number {
    const id = nextId(db.data.teams);
    db.data.teams.push({ id, name, owner_id: ownerId });
    for (const uid of memberIds) {
      if (!db.data.team_members.find(m=>m.team_id===id && m.user_id===uid)) {
        db.data.team_members.push({ team_id: id, user_id: uid });
      }
    }
    db.write();
    return id;
  },
  listTeams(ownerId: number) {
    return db.data.teams.filter(t=>t.owner_id===ownerId).map(t=>({
      id: t.id,
      name: t.name,
      members: db.data.team_members.filter(m=>m.team_id===t.id).map(m=>m.user_id)
    }));
  }
};


