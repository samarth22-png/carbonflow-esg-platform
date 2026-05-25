import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const { login, error } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    
    setLoading(true);
    try {
      await login(username, password);
    } catch (err) {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (userType: 'analyst' | 'admin') => {
    setLoading(true);
    const user = userType === 'admin' ? 'admin_global' : 'analyst_global';
    try {
      await login(user, 'testpass123');
    } catch (err) {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 font-sans">
      <div className="w-full max-w-sm p-8 bg-[#0f172a] rounded-xl border border-slate-800 shadow-xl">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="mx-auto w-10 h-10 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-slate-950 text-xl mb-3">
            C
          </div>
          <h1 className="text-xl font-bold text-white">CarbonFlow</h1>
          <p className="text-xs text-slate-400 mt-1">Sustainability Data Platform</p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3 bg-red-950/40 border border-red-900/50 rounded-lg text-xs text-red-200 flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white placeholder-slate-500 outline-none text-sm focus:border-emerald-500 transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white placeholder-slate-500 outline-none text-sm focus:border-emerald-500 transition-all"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-sm transition-all flex items-center justify-center space-x-1"
          >
            {loading ? <span>Connecting...</span> : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Quick access */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-800"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-[#0f172a] px-2 text-slate-500 tracking-wider">Demo Profiles</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handleQuickLogin('analyst')}
            disabled={loading}
            className="p-2 border border-slate-800 hover:border-emerald-500 bg-slate-950/40 rounded-lg text-center transition-all"
          >
            <div className="text-[11px] text-slate-300 font-bold">Analyst Profile</div>
            <div className="text-[9px] text-slate-500 mt-0.5">analyst_global</div>
          </button>

          <button
            onClick={() => handleQuickLogin('admin')}
            disabled={loading}
            className="p-2 border border-slate-800 hover:border-emerald-500 bg-slate-950/40 rounded-lg text-center transition-all"
          >
            <div className="text-[11px] text-slate-300 font-bold">Admin Profile</div>
            <div className="text-[9px] text-slate-500 mt-0.5">admin_global</div>
          </button>
        </div>
      </div>
    </div>
  );
};
