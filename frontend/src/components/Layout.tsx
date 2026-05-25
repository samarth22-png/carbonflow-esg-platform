import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  UploadCloud, 
  FileSpreadsheet, 
  History, 
  LogOut, 
  ShieldAlert, 
  Building,
  User as UserIcon
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const navigation = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Ingestion / Upload', href: '/upload', icon: UploadCloud },
    { name: 'Records Review', href: '/records', icon: FileSpreadsheet },
    { name: 'Audit History', href: '/audit', icon: History },
  ];

  return (
    <div className="min-h-screen flex bg-[#080d1a]">
      {/* Sidebar */}
      <aside className="w-64 bg-[#0f172a] border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div>
          {/* Logo */}
          <div className="h-16 flex items-center px-6 border-b border-slate-800 bg-[#0c1224]">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-slate-900 text-lg">
                C
              </div>
              <span className="font-bold text-xl tracking-tight text-white">
                Carbon<span className="text-emerald-400">Flow</span>
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="mt-6 px-4 space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500/10 text-emerald-400 border-l-2 border-emerald-400'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User profile footer */}
        <div className="p-4 border-t border-slate-800 bg-[#0b101d]">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-300">
              <UserIcon className="w-5 h-5" />
            </div>
            <div className="truncate">
              <div className="text-sm font-semibold text-white truncate">{user?.username}</div>
              <div className="text-xs text-slate-400 flex items-center space-x-1">
                <span>{user?.role === 'admin' ? 'Administrator' : 'ESG Analyst'}</span>
                {user?.role === 'admin' && (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 inline" />
                )}
              </div>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2 border border-slate-700 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 hover:bg-rose-500/5 rounded-lg text-sm font-medium transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-slate-800 bg-[#0f172a]/70 backdrop-blur-md flex items-center justify-between px-8 z-10">
          <div className="flex items-center space-x-2 text-slate-300">
            <Building className="w-5 h-5 text-emerald-400" />
            <span className="font-semibold text-slate-100">{user?.organization_name}</span>
            <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">
              Tenant Environment
            </span>
          </div>

          <div className="flex items-center space-x-4 text-xs text-slate-400">
            <span>Server status: <span className="text-emerald-400 font-semibold">Online</span></span>
            <span className="h-4 w-px bg-slate-800"></span>
            <span>OS timezone: <span className="text-slate-200">UTC</span></span>
          </div>
        </header>

        {/* View container */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
