import { clearAuth, getAuth } from '../lib/auth';

export default function TopBar() {
  const auth = getAuth();
  return (
    <div className="glass-effect border-b border-slate-700/50 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
          </div>
          <div>
            <div className="text-xl font-bold gradient-text">TaskFlow</div>
            <div className="text-sm text-slate-400">Employee Management System</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {auth && (
            <div className="flex items-center gap-3 px-4 py-2 bg-slate-700/50 rounded-lg border border-slate-600/50">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-blue-500 flex items-center justify-center text-white font-bold text-sm">
                {auth.user.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-sm font-medium text-slate-100">{auth.user.name}</div>
                <div className="text-xs text-slate-400">{auth.user.role.toUpperCase()}</div>
              </div>
            </div>
          )}
          <button className="btn btn-danger" onClick={() => { clearAuth(); location.href = '/login'; }}>
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}


