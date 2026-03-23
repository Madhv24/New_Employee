import { useEffect, useState } from 'react';
import axios from 'axios';
import TopBar from '../../components/TopBar';
import { API_URL, getAuth } from '../../lib/auth';
import { downloadWithAuth } from '../../lib/download';
import { getObjectUrlWithAuth, revokeObjectUrl } from '../../lib/view';
import { uploadPublicFile } from '../../lib/supabase';

type Stats = { total: number; pending: number; inProgress: number; completed: number; failed: number };

export default function EmployeeDashboard() {
  const auth = getAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [uploadFor, setUploadFor] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [openFilesFor, setOpenFilesFor] = useState<number | null>(null);
  const [filesByTask, setFilesByTask] = useState<Record<number, any[]>>({});
  const [fileError, setFileError] = useState<string>('');
  const [filter, setFilter] = useState<'All'|'Pending'|'In Progress'|'Completed'|'Failed'>('All');
  const [typeFilter, setTypeFilter] = useState<'All'|'Individual'|'Team'>('All');
  function formatDate(d?: string | null) {
    if (!d) return '—';
    try { return new Date(d).toLocaleDateString(); } catch { return d; }
  }

  useEffect(() => {
    if (!auth) { location.href = '/login'; return; }
    if (auth.user.role !== 'employee') { location.href = '/admin'; return; }
    const headers = { Authorization: `Bearer ${auth.token}` };
    axios.get(`${API_URL}/tasks/stats/employee`, { headers }).then(r => setStats(r.data));
    axios.get(`${API_URL}/tasks/mine`, { headers }).then(r => setTasks(r.data.tasks));
  }, []);

  async function changeStatus(id: number, status: string) {
    const headers = { Authorization: `Bearer ${auth!.token}` };
    await axios.patch(`${API_URL}/tasks/${id}/status`, { status }, { headers });
    const r = await axios.get(`${API_URL}/tasks/mine`, { headers });
    setTasks(r.data.tasks);
    const statsRes = await axios.get(`${API_URL}/tasks/stats/employee`, { headers });
    setStats(statsRes.data);
  }

  async function upload(id: number) {
    if (!file) return;
    const headers = { Authorization: `Bearer ${auth!.token}` };
    try {
      const { url } = await uploadPublicFile('taskfiles', file, `employee/${auth!.user.id}/`);
      await axios.post(`${API_URL}/files/${id}`, { externalUrl: url, originalName: file.name, mimeType: file.type }, { headers });
    } catch (e) {
      // fallback: try uploading to backend if supabase fails
      const fd = new FormData();
      fd.append('file', file);
      await axios.post(`${API_URL}/files/${id}`, fd, { headers });
    }
    setUploadFor(null);
    setFile(null);
  }

  async function downloadFile(f: any) {
    setFileError('');
    try {
      if (f.is_external && typeof f.file_path === 'string') {
        window.open(f.file_path, '_blank');
        return;
      }
      await downloadWithAuth(`${API_URL}/files/download/${f.id}`, f.original_name || 'file', auth!.token);
    } catch (e: any) {
      setFileError(e?.message || 'Download failed');
    }
  }

  async function viewFile(f: any) {
    setFileError('');
    try {
      if (f.is_external && typeof f.file_path === 'string') {
        window.open(f.file_path, '_blank');
        return;
      }
      const { href } = await getObjectUrlWithAuth(`${API_URL}/files/download/${f.id}`, auth!.token);
      window.open(href, '_blank');
      setTimeout(()=>revokeObjectUrl(href), 10000);
    } catch (e: any) {
      setFileError(e?.message || 'View failed');
    }
  }

  async function toggleFiles(taskId: number) {
    if (openFilesFor === taskId) { setOpenFilesFor(null); return; }
    setOpenFilesFor(taskId);
    if (!filesByTask[taskId]) {
      const headers = { Authorization: `Bearer ${auth!.token}` };
      const r = await axios.get(`${API_URL}/files/${taskId}`, { headers });
      setFilesByTask(prev => ({ ...prev, [taskId]: r.data.files }));
    }
  }

  return (
    <div className="min-h-screen">
      <TopBar />
      <div className="p-6 animate-fade-in-up">
        <div className="mb-8">
          <div className="text-4xl font-bold gradient-text mb-2">My Tasks</div>
          <div className="text-slate-400 text-lg">Track your assigned tasks and progress</div>
        </div>
        
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            <Stat label="Total Tasks" value={stats.total} onClick={()=>setFilter('All')} active={filter==='All'} icon="📊" />
            <Stat label="Pending" value={stats.pending} onClick={()=>setFilter('Pending')} active={filter==='Pending'} icon="⏳" />
            <Stat label="In Progress" value={stats.inProgress} onClick={()=>setFilter('In Progress')} active={filter==='In Progress'} icon="🔄" />
            <Stat label="Completed" value={stats.completed} onClick={()=>setFilter('Completed')} active={filter==='Completed'} icon="✅" />
            <Stat label="Failed" value={stats.failed} onClick={()=>setFilter('Failed')} active={filter==='Failed'} icon="❌" />
          </div>
        )}

        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <TypePill label="All" active={typeFilter==='All'} onClick={()=>setTypeFilter('All')} />
            <TypePill label="Individual" active={typeFilter==='Individual'} onClick={()=>setTypeFilter('Individual')} />
            <TypePill label="Team" active={typeFilter==='Team'} onClick={()=>setTypeFilter('Team')} />
          </div>
          <div className="text-sm text-slate-400">
            {tasks.filter(t => {
              const typeMatch = typeFilter==='All' ? true : typeFilter==='Individual' ? !t.team_id : !!t.team_id;
              const statusMatch = filter==='All' ? true : t.status === filter;
              return typeMatch && statusMatch;
            }).length} tasks found
          </div>
        </div>
        <div className="space-y-4">
          {tasks.filter(t => {
            const typeMatch = typeFilter==='All' ? true : typeFilter==='Individual' ? !t.team_id : !!t.team_id;
            const statusMatch = filter==='All' ? true : t.status === filter;
            return typeMatch && statusMatch;
          }).map(t => (
            <div key={t.id} className="task-card">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="font-bold text-slate-100 text-lg mb-2">{t.title}</div>
                  <div className="text-sm text-slate-400 line-clamp-2 mb-3">{t.description}</div>
                  
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`badge ${t.team_id ? 'badge-progress' : 'badge-pending'}`}>
                      {t.team_id ? 'Team Task' : 'Individual Task'}
                    </span>
                    {t.team_id && t.team_name && <span className="font-bold text-blue-400">{t.team_name}</span>}
                    <span className="text-sm text-slate-400">
                      Assigned by <span className="text-blue-300 font-medium">{t.created_by_name || 'Admin'}</span>
                    </span>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className={`badge badge-${t.priority.toLowerCase()}`}>Priority: {t.priority}</span>
                    <span className="badge badge-pending">Due: {formatDate(t.due_date)}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 ml-4">
                  <div className={`status-indicator status-${t.status.toLowerCase().replace(' ', '')}`}></div>
                  {t.status === 'Completed' && (
                    <span title="Completed" className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-500 text-white text-sm font-bold">
                      ✓
                    </span>
                  )}
                  <select className="input w-44" value={t.status} onChange={e=>changeStatus(t.id, e.target.value)} disabled={!!t.ended_at}>
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                    <option>Failed</option>
                  </select>
                </div>
              </div>
              {t.ended_at && (
                <div className="mt-2 text-xs text-green-400">Task ended by admin</div>
              )}
              {t.status === 'Completed' && (
                <div className="mt-2 text-xs text-green-400 flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-green-600 text-white">✓</span>
                  Completed
                </div>
              )}
              <div className="mt-4 flex items-center gap-3">
                <button className="btn btn-secondary" onClick={()=>toggleFiles(t.id)}>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  {openFilesFor===t.id?'Hide Files':'View Files'}
                </button>
              </div>
              {openFilesFor===t.id && (
                <div className="mt-4 space-y-4">
                  {fileError && <div className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3">{fileError}</div>}
                  {(filesByTask[t.id]||[]).map(f => (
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
                            <div className="text-xs text-slate-400">Uploaded by {f.uploaded_by_role}{f.uploaded_by_name ? ` · ${f.uploaded_by_name}` : ''}</div>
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
                      {f.suggestion && (
                        <div className={`mt-3 p-3 rounded-lg border ${f.suggestion.status==='ok' ? 'bg-green-500/10 border-green-500/20 text-green-300' : 'bg-yellow-500/10 border-yellow-500/20 text-yellow-300'}`}>
                          <div className="text-sm font-medium mb-1">
                            Admin Suggestion{f.suggestion.type ? ` (${f.suggestion.type})` : ''}
                          </div>
                          <div className="text-xs">{f.suggestion.message}</div>
                        </div>
                      )}
                    </div>
                  ))}
                  {(!filesByTask[t.id] || filesByTask[t.id].length===0) && (
                    <div className="text-center py-8 text-slate-400">
                      <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <div className="text-sm">No files uploaded yet</div>
                    </div>
                  )}
                </div>
              )}
              <div className="mt-4 flex items-center gap-3">
                {!t.ended_at && (uploadFor === t.id ? (
                  <div className="flex items-center gap-3 w-full">
                    <input 
                      type="file" 
                      onChange={e=>setFile(e.target.files?.[0] ?? null)} 
                      className="flex-1 input"
                    />
                    <button className="btn btn-success" onClick={()=>upload(t.id)}>
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      Upload
                    </button>
                    <button className="btn btn-secondary" onClick={()=>{ setUploadFor(null); setFile(null); }}>
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Cancel
                    </button>
                  </div>
                ) : (!t.ended_at && (
                  <button className="btn btn-primary" onClick={()=>setUploadFor(t.id)}>
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    Upload Submission
                  </button>
                )))}
              </div>
            </div>
          ))}
        </div>
      </div>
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

function TypePill({ label, active, onClick }: { label: string; active?: boolean; onClick: ()=>void }) {
  return (
    <button onClick={onClick} className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 clickable ${active ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg' : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50 border border-slate-600/50'}`}>
      {label}
    </button>
  );
}


