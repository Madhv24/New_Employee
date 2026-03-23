import { useEffect, useState } from 'react';
import axios from 'axios';
import TopBar from '../../components/TopBar';
import { API_URL, getAuth } from '../../lib/auth';
import { uploadPublicFile } from '../../lib/supabase';
import { downloadWithAuth } from '../../lib/download';
import { getObjectUrlWithAuth, revokeObjectUrl } from '../../lib/view';

type Stats = { total: number; pending: number; inProgress: number; completed: number; failed: number };

export default function AdminDashboard() {
  const auth = getAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [files, setFiles] = useState<any[]>([]);
  const [filter, setFilter] = useState<'All'|'Pending'|'In Progress'|'Completed'|'Failed'>('All');
  const [typeFilter, setTypeFilter] = useState<'All'|'Individual'|'Team'>('All');
  function formatDate(d?: string | null) {
    if (!d) return '—';
    try { return new Date(d).toLocaleDateString(); } catch { return d as any; }
  }
  useEffect(()=>{
    const i = setInterval(()=>{
      if (selectedTask) {
        // pull latest files into component state if window cache exists
        const w: any = window as any;
        if (w.__admin_files) setFiles(w.__admin_files);
      }
    }, 500);
    return ()=>clearInterval(i);
  }, [selectedTask]);
  const [showModal, setShowModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [editingSuggestionFor, setEditingSuggestionFor] = useState<number | null>(null);
  const [editMsg, setEditMsg] = useState('');
  const [editType, setEditType] = useState('');
  const [editStatus, setEditStatus] = useState<'ok'|'correction'>('ok');

  useEffect(() => {
    if (!auth) { location.href = '/login'; return; }
    if (auth.user.role !== 'admin') { location.href = '/employee'; return; }
    const headers = { Authorization: `Bearer ${auth.token}` };
    axios.get(`${API_URL}/tasks/stats`, { headers }).then(r => setStats(r.data));
    axios.get(`${API_URL}/tasks/mine`, { headers }).then(r => setTasks(r.data.tasks));
  }, []);

  return (
    <div className="min-h-screen">
      <TopBar />
      <div className="p-6 animate-fade-in-up">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="text-4xl font-bold gradient-text mb-2">Admin Dashboard</div>
            <div className="text-slate-400 text-lg">Manage tasks and monitor team performance</div>
          </div>
          <div className="flex gap-4">
            <button className="btn btn-secondary" onClick={()=>setShowTeamModal(true)}>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-1.656-1.343-3-3-3H7m10 0V7a3 3 0 00-3-3H7a3 3 0 00-3 3v11a3 3 0 003 3h10z" />
              </svg>
              Create Team
            </button>
            <button className="btn btn-primary" onClick={()=>setShowModal(true)}>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Create Task
            </button>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            <Stat label="Total Tasks" value={stats.total} active={filter==='All'} onClick={()=>setFilter('All')} icon="📊" />
            <Stat label="Pending" value={stats.pending} active={filter==='Pending'} onClick={()=>setFilter('Pending')} icon="⏳" />
            <Stat label="In Progress" value={stats.inProgress} active={filter==='In Progress'} onClick={()=>setFilter('In Progress')} icon="🔄" />
            <Stat label="Completed" value={stats.completed} active={filter==='Completed'} onClick={()=>setFilter('Completed')} icon="✅" />
            <Stat label="Failed" value={stats.failed} active={filter==='Failed'} onClick={()=>setFilter('Failed')} icon="❌" />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="text-xl font-bold text-slate-100">{filter==='All' ? 'All Tasks' : `${filter} Tasks`}</div>
                <div className="text-sm text-slate-400">{filteredTasks(tasks, filter, typeFilter).length} tasks found</div>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse-slow"></div>
                <div className="text-xs text-slate-400 ml-2">Live</div>
              </div>
            </div>
            <div className="flex items-center gap-2 mb-6">
              <TypePill label="All" active={typeFilter==='All'} onClick={()=>setTypeFilter('All')} />
              <TypePill label="Individual" active={typeFilter==='Individual'} onClick={()=>setTypeFilter('Individual')} />
              <TypePill label="Team" active={typeFilter==='Team'} onClick={()=>setTypeFilter('Team')} />
            </div>
            <div className="space-y-4">
              {filteredTasks(tasks, filter, typeFilter).map(t => (
                <button key={t.id} onClick={()=>{ setSelectedTask(t); fetchFiles(t.id); }} className={`task-card ${selectedTask?.id===t.id?'ring-2 ring-blue-500/50 bg-blue-500/5':''}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="font-bold text-slate-100 text-lg mb-1">{t.title}</div>
                      <div className="text-sm text-slate-400 line-clamp-2">{t.description}</div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <div className={`status-indicator status-${t.status.toLowerCase().replace(' ', '')}`}></div>
                      {t.status === 'Completed' && (
                        <span title="Completed" className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-500 text-white text-sm font-bold">
                          ✓
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`badge ${t.team_id ? 'badge-progress' : 'badge-pending'}`}>
                      {t.team_id ? 'Team Task' : 'Individual Task'}
                    </span>
                    {t.team_id && t.team_name && <span className="font-bold text-blue-400">{t.team_name}</span>}
                    <span className="text-sm text-slate-400">
                      Created by <span className="text-blue-300 font-medium">{t.created_by_name || 'You'}</span>
                    </span>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`badge badge-${t.priority.toLowerCase()}`}>Priority: {t.priority}</span>
                    <span className="badge badge-pending">Due: {formatDate(t.due_date)}</span>
                    {t.ended_at && <span className="badge badge-completed">Ended</span>}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-300">Status: {t.status}</span>
                    <div className="text-xs text-slate-500 clickable">
                      Click to view details →
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="text-xl font-bold text-slate-100">Task Files</div>
                <div className="text-sm text-slate-400">
                  {selectedTask ? `${files.length} files` : 'Select a task to view files'}
                </div>
              </div>
              {selectedTask && (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse-slow"></div>
                  <div className="text-xs text-slate-400">Active</div>
                </div>
              )}
            </div>
            {selectedTask ? (
              <div className="space-y-4">
                <div className="mb-2 flex items-center gap-3">
                  {!selectedTask.ended_at ? (
                    <button className="btn btn-primary" onClick={async()=>{
                      const auth = getAuth(); if (!auth) return; const headers={Authorization:`Bearer ${auth.token}`};
                      await axios.post(`${API_URL}/tasks/${selectedTask.id}/end`, {}, { headers });
                      const tasksRes = await axios.get(`${API_URL}/tasks/mine`, { headers });
                      setTasks(tasksRes.data.tasks);
                      const updated = tasksRes.data.tasks.find((t:any)=>t.id===selectedTask.id);
                      setSelectedTask(updated);
                    }}>End Task</button>
                  ) : (
                    <button className="btn" onClick={async()=>{
                      const auth = getAuth(); if (!auth) return; const headers={Authorization:`Bearer ${auth.token}`};
                      await axios.post(`${API_URL}/tasks/${selectedTask.id}/reopen`, {}, { headers });
                      const tasksRes = await axios.get(`${API_URL}/tasks/mine`, { headers });
                      setTasks(tasksRes.data.tasks);
                      const updated = tasksRes.data.tasks.find((t:any)=>t.id===selectedTask.id);
                      setSelectedTask(updated);
                    }}>Edit (Reopen)</button>
                  )}
                </div>
                {files.map(f => (
                  <div key={f.id} className="glass-effect p-4 rounded-xl hover:bg-slate-700/30 transition-all duration-300">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <div>
                          <div className="font-bold text-slate-100 text-sm">{f.original_name}</div>
                          <div className="text-xs text-slate-400">{f.uploaded_by_role}{f.uploaded_by_name ? ` · ${f.uploaded_by_name}` : ''}</div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button className="btn btn-secondary" onClick={()=>viewFile(f)}>
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          View
                        </button>
                        <button className="btn btn-primary" onClick={()=>downloadFile(f)}>
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          Download
                        </button>
                      </div>
                    </div>
                    <div className="mt-3">
                      {editingSuggestionFor === f.id ? (
                        <div className="w-full space-y-2">
                          <div className="flex items-center gap-2">
                            <select className="input w-40" value={editStatus} onChange={e=>setEditStatus(e.target.value as any)}>
                              <option value="ok">OK</option>
                              <option value="correction">Needs Correction</option>
                            </select>
                            <input className="input w-64" placeholder="Type (e.g., Suggestion)" value={editType} onChange={e=>setEditType(e.target.value)} />
                            <button className="btn" onClick={()=>{ setEditingSuggestionFor(null); }}>Cancel</button>
                            <button className="btn btn-primary" onClick={async()=>{
                              const auth = getAuth(); if (!auth) return; const headers={Authorization:`Bearer ${auth.token}`};
                              await axios.post(`${API_URL}/files/action/suggest/${f.id}`, { message: editMsg, status: editStatus, type: editType || undefined }, { headers });
                              await fetchFiles(selectedTask.id);
                              setEditingSuggestionFor(null);
                            }}>Save</button>
                          </div>
                          <textarea className="input w-full h-32 resize-y" placeholder="Write the suggestion details..." value={editMsg} onChange={e=>setEditMsg(e.target.value)} />
                        </div>
                      ) : (
                        <>
                          <div className="mt-2 text-xs flex items-center gap-3">
                            {f.suggestion ? (
                              <span className={`${f.suggestion.status==='ok' ? 'text-green-400' : 'text-yellow-300'}`}>
                                Suggestion{f.suggestion.type ? ` (${f.suggestion.type})` : ''}: {f.suggestion.message}
                              </span>
                            ) : (
                              <span className="text-neutral-400">No suggestion yet</span>
                            )}
                            <button className="btn" onClick={()=>{
                              setEditingSuggestionFor(f.id);
                              setEditStatus(f.suggestion?.status || 'ok');
                              setEditType(f.suggestion?.type || '');
                              setEditMsg(f.suggestion?.message || '');
                            }}>Edit</button>
                          </div>
                          <div className="mt-2">
                            <SuggestionForm file={f} onSaved={()=>fetchFiles(selectedTask.id)} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {files.length===0 && <div className="text-neutral-400 text-sm">No files yet.</div>}
              </div>
            ) : (
              <div className="text-neutral-400 text-sm">Select a task to view files and submissions.</div>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <CreateTaskModal onClose={()=>setShowModal(false)} onCreated={()=>{ setShowModal(false); const headers={Authorization:`Bearer ${auth!.token}`}; axios.get(`${API_URL}/tasks/mine`, { headers }).then(r=>setTasks(r.data.tasks)); axios.get(`${API_URL}/tasks/stats`, { headers }).then(r => setStats(r.data)); }} />
        </div>
      )}
      {showTeamModal && (
        <div className="modal-overlay">
          <CreateTeamModal onClose={()=>setShowTeamModal(false)} />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, onClick, active, icon }: { label: string; value: number; onClick?: ()=>void; active?: boolean; icon?: string }) {
  return (
    <button onClick={onClick} className={`stat-card ${active ? 'active' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-slate-400 text-sm font-medium">{label}</div>
        {icon && <div className="text-2xl">{icon}</div>}
      </div>
      <div className="text-3xl font-bold gradient-text">{value}</div>
      {onClick && (
        <div className="mt-2 text-xs text-slate-500 group-hover:text-slate-400 transition-colors">
          Click to filter
        </div>
      )}
    </button>
  );
}

function CreateTaskModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const auth = getAuth()!;
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'Low'|'Medium'|'High'>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [assignees, setAssignees] = useState<number[]>([]);
  const [employees, setEmployees] = useState<{id:number;name:string;email:string;position?:string|null}[]>([]);
  const [teamId, setTeamId] = useState<number | ''>('');
  const [teams, setTeams] = useState<{id:number;name:string}[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (assignees.length === 0 && !teamId) { setError('Select at least one employee or a team'); return; }
      const headers = { Authorization: `Bearer ${auth.token}` };
      const assigneeIds = assignees;
      const r = await axios.post(`${API_URL}/tasks`, { title, description, priority, dueDate, assigneeIds, teamId: teamId || undefined }, { headers });
      const taskId = r.data.id;
      if (file) {
        try {
          // Upload to Supabase storage 'taskfiles' bucket
          const { url } = await uploadPublicFile('taskfiles', file, `admin/${auth.user.id}/`);
          // Store reference in backend as an external file
          await axios.post(`${API_URL}/files/${taskId}`, { externalUrl: url, originalName: file.name, mimeType: file.type }, { headers });
        } catch (e) {
          // Fallback: upload directly to backend if Supabase upload fails
          const fd = new FormData();
          fd.append('file', file);
          await axios.post(`${API_URL}/files/${taskId}`, fd, { headers });
        }
      }
      onCreated();
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to create task';
      setError(msg);
    }
  }

  return (
    <div className="modal-content">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-2xl font-bold gradient-text">Create New Task</div>
          <div className="text-sm text-slate-400">Assign tasks to individuals or teams</div>
        </div>
        <button onClick={onClose} className="icon-button">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <form className="space-y-6" onSubmit={submit}>
          <div>
            <label className="text-sm font-medium text-slate-300 mb-2 block">Task Title</label>
            <input className="input" value={title} onChange={e=>setTitle(e.target.value)} required placeholder="Enter task title..." />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-300 mb-2 block">Description</label>
            <textarea className="input h-24 resize-y" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the task details..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">Priority</label>
              <select className="input" value={priority} onChange={e=>setPriority(e.target.value as any)}>
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">Due Date</label>
              <input className="input" type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} />
            </div>
          </div>
          <EmployeeSelect value={assignees} onChange={setAssignees} employees={employees} setEmployees={setEmployees} />
          <div>
            <label className="text-sm text-neutral-400">Or Select Team</label>
            <select className="input mt-1" value={String(teamId)} onFocus={async()=>{
              if (teams.length) return; const headers={ Authorization: `Bearer ${auth.token}` }; const r = await axios.get(`${API_URL}/tasks/teams`, { headers }); setTeams(r.data.teams);
            }} onChange={e=> setTeamId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">(None)</option>
              {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-neutral-400">Attach Files</label>
            <input className="mt-1" type="file" onChange={e=>setFile(e.target.files?.[0] ?? null)} />
          </div>
          {error && <div className="text-red-400 text-sm">{error}</div>}
          <div className="flex justify-end gap-3">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary">Create Task</button>
          </div>
        </form>
    </div>
  );
}
async function fetchFiles(taskId: number) {
  const auth = getAuth();
  if (!auth) return;
  const headers = { Authorization: `Bearer ${auth.token}` };
  const r = await axios.get(`${API_URL}/files/${taskId}`, { headers });
  // Store in global temp via window to avoid prop drilling here
  (window as any).__admin_files = r.data.files;
}

async function downloadFile(f: any) {
  if (f.is_external && typeof f.file_path === 'string') {
    window.open(f.file_path, '_blank');
    return;
  }
  const auth = getAuth();
  if (!auth) return;
  await downloadWithAuth(`${API_URL}/files/download/${f.id}`, f.original_name || 'file', auth.token);
}

async function viewFile(f: any) {
  if (f.is_external && typeof f.file_path === 'string') {
    window.open(f.file_path, '_blank');
    return;
  }
  const auth = getAuth();
  if (!auth) return;
  const { href } = await getObjectUrlWithAuth(`${API_URL}/files/download/${f.id}`, auth.token);
  window.open(href, '_blank');
  setTimeout(()=>revokeObjectUrl(href), 10000);
}

function filteredTasks(list: any[], filter: 'All'|'Pending'|'In Progress'|'Completed'|'Failed', typeFilter: 'All'|'Individual'|'Team') {
  let result = list;
  if (filter !== 'All') result = result.filter(t => t.status === filter);
  if (typeFilter === 'Individual') result = result.filter(t => !t.team_id);
  if (typeFilter === 'Team') result = result.filter(t => !!t.team_id);
  return result;
}

function TypePill({ label, active, onClick }: { label: string; active?: boolean; onClick: ()=>void }) {
  return (
    <button onClick={onClick} className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 clickable ${active ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg' : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50 border border-slate-600/50'}`}>
      {label}
    </button>
  );
}

function EmployeeSelect({ value, onChange, employees, setEmployees }: { value: number[]; onChange: (ids:number[])=>void; employees: {id:number;name:string;email:string}[]; setEmployees: (e:any)=>void }) {
  const auth = getAuth()!;
  async function load() {
    const headers = { Authorization: `Bearer ${auth.token}` };
    const r = await axios.get(`${API_URL}/tasks/employees`, { headers });
    setEmployees(r.data.employees);
  }
  return (
    <div>
      <label className="text-sm text-neutral-400">Assign To</label>
      <select 
        className="input mt-1" 
        onFocus={load} 
        value={value.length > 0 ? value[0] : ''} 
        onChange={e=>{
          const selectedId = Number(e.target.value);
          if (selectedId) {
            onChange([selectedId]);
          } else {
            onChange([]);
          }
        }}
      >
        <option value="">Select an employee...</option>
        {employees.map(emp => (
          <option key={emp.id} value={emp.id}>{emp.name} · {emp.position || '—'}</option>
        ))}
      </select>
    </div>
  );
}

function CreateTeamModal({ onClose }: { onClose: () => void }) {
  const auth = getAuth()!;
  const [name, setName] = useState('');
  const [members, setMembers] = useState<number[]>([]);
  const [employees, setEmployees] = useState<{id:number;name:string;email:string}[]>([]);
  const [teams, setTeams] = useState<{id:number;name:string;members:number[]}[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    (async () => {
      const headers = { Authorization: `Bearer ${auth.token}` };
      const r1 = await axios.get(`${API_URL}/tasks/employees`, { headers });
      setEmployees(r1.data.employees);
      const r2 = await axios.get(`${API_URL}/tasks/teams`, { headers });
      setTeams(r2.data.teams || []);
    })();
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    try {
      if (!name.trim() || members.length===0) { setError('Enter team name and select members'); return; }
      const headers = { Authorization: `Bearer ${auth.token}` };
      await axios.post(`${API_URL}/tasks/teams`, { name, memberIds: members }, { headers });
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to create team');
    }
  }
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4">
      <div className="card w-full max-w-lg p-6">
        <div className="text-xl font-semibold mb-4">Create Team</div>
        <form className="space-y-4" onSubmit={submit}>
          <div>
            <label className="text-sm text-neutral-400">Load Existing Team (optional)</label>
            <select className="input mt-1" onChange={e=>{
              const id = Number(e.target.value);
              const t = teams.find(x=>x.id===id);
              if (t) {
                setName(t.name + ' (copy)');
                setMembers(t.members);
              }
            }}>
              <option value="">(None)</option>
              {teams.map(t=> (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-neutral-400">Team Name</label>
            <input className="input mt-1" value={name} onChange={e=>setName(e.target.value)} />
          </div>
          <div>
            <label className="text-sm text-neutral-400">Assign Members</label>
            <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-neutral-700">
              {employees.map(emp => {
                const checked = members.includes(emp.id);
                return (
                  <label key={emp.id} className="flex items-center gap-3 px-3 py-2 border-b border-neutral-800 last:border-b-0 cursor-pointer hover:bg-neutral-800">
                    <input
                      type="checkbox"
                      className="accent-blue-600"
                      checked={checked}
                      onChange={() => {
                        setMembers(prev => checked ? prev.filter(id => id !== emp.id) : [...prev, emp.id]);
                      }}
                    />
                    <span className="text-sm">{emp.name} · {emp.position || '—'}</span>
                  </label>
                );
              })}
              {employees.length===0 && <div className="px-3 py-6 text-sm text-neutral-400">No employees available</div>}
            </div>
          </div>
          {error && <div className="text-red-400 text-sm">{error}</div>}
          <div className="flex justify-end gap-3">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary">Create Team</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SuggestionForm({ file, onSaved }: { file: any; onSaved: ()=>void }) {
  const auth = getAuth()!;
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'ok'|'correction'>('ok');
  const [type, setType] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  async function save() {
    setError(''); setOk('');
    if (!message.trim()) { setError('Enter a suggestion message'); return; }
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${auth.token}` };
      await axios.post(`${API_URL}/files/action/suggest/${file.id}`, { message, status, type: type || undefined }, { headers });
      setMessage('');
      setType('');
      setOk('Saved');
      await onSaved();
    } finally { setLoading(false); }
  }
  return (
    <div className="w-full space-y-2">
      <div className="flex items-center gap-2">
        <select className="input w-40" value={status} onChange={e=>setStatus(e.target.value as any)}>
          <option value="ok">OK</option>
          <option value="correction">Needs Correction</option>
        </select>
        <input className="input w-64" placeholder="Type (e.g., Suggestion)" value={type} onChange={e=>setType(e.target.value)} />
        <button disabled={loading} className="btn btn-primary" onClick={save}>{loading ? 'Saving...' : 'Save'}</button>
      </div>
      <textarea className="input w-full h-32 resize-y" placeholder="Write the suggestion details..." value={message} onChange={e=>setMessage(e.target.value)} />
      <div className="text-xs">
        {error && <span className="text-red-400 mr-3">{error}</span>}
        {ok && <span className="text-green-400">{ok}</span>}
      </div>
    </div>
  );
}


