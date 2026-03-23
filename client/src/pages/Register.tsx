import { useState } from 'react';
import axios from 'axios';
import { API_URL, saveAuth } from '../lib/auth';
import { supaSignUp } from '../lib/supabaseAuth';

export default function Register() {
  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const [department, setDepartment] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'employee'>('employee');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await supaSignUp(email, password, { name, position, department, role });
      const res = await axios.post(`${API_URL}/auth/register`, { name, position, department, email, password, role });
      saveAuth(res.data.token, res.data.user);
      location.href = `/${res.data.user.role}`;
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Registration failed');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="glass-effect w-full max-w-2xl p-8 rounded-2xl shadow-2xl">
        <div className="text-center mb-8">
          <div className="text-4xl font-bold gradient-text mb-2">Create Account</div>
          <div className="text-slate-400 text-lg">Join our task management system</div>
        </div>
        <form onSubmit={submit} className="grid grid-cols-2 gap-6">
          <div className="col-span-2">
            <label className="text-sm font-medium text-slate-300 mb-2 block">Full Name</label>
            <input className="input" value={name} onChange={e=>setName(e.target.value)} required placeholder="Enter your full name..." />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-300 mb-2 block">Position</label>
            <input className="input" value={position} onChange={e=>setPosition(e.target.value)} placeholder="e.g., Developer, Manager..." />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-300 mb-2 block">Department</label>
            <input className="input" value={department} onChange={e=>setDepartment(e.target.value)} placeholder="e.g., Engineering, Marketing..." />
          </div>
          <div className="col-span-2">
            <label className="text-sm font-medium text-slate-300 mb-2 block">Email Address</label>
            <input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="Enter your email..." />
          </div>
          <div className="col-span-2">
            <label className="text-sm font-medium text-slate-300 mb-2 block">Password</label>
            <div className="relative">
              <input 
                className="input pr-12" 
                type={showPassword ? "text" : "password"} 
                value={password} 
                onChange={e=>setPassword(e.target.value)} 
                required 
                placeholder="Create a strong password..."
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 pr-3 flex items-center clickable"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <svg className="h-5 w-5 text-slate-400 hover:text-slate-300 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5 text-slate-400 hover:text-slate-300 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div className="col-span-2 grid grid-cols-2 gap-3">
            <button type="button" className={`px-4 py-3 rounded-lg font-medium transition-all duration-300 clickable ${role==='employee'?'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg':'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50 border border-slate-600/50'}`} onClick={()=>setRole('employee')}>
              <div className="flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                Employee
              </div>
            </button>
            <button type="button" className={`px-4 py-3 rounded-lg font-medium transition-all duration-300 clickable ${role==='admin'?'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg':'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50 border border-slate-600/50'}`} onClick={()=>setRole('admin')}>
              <div className="flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                Admin
              </div>
            </button>
          </div>
          {error && <div className="col-span-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3">{error}</div>}
          <div className="col-span-2">
            <button className="btn btn-primary w-full py-3">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
              Create Account
            </button>
          </div>
          <div className="col-span-2 text-center text-sm text-slate-400">Already have an account? <a className="text-blue-400 hover:text-blue-300 transition-colors clickable" href="/login">Login</a></div>
        </form>
      </div>
    </div>
  );
}


