import React, { useEffect, useState } from 'react';
import { api } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { History, Eye, RefreshCw } from 'lucide-react';

interface AuditLogItem {
  id: string;
  field_changed: string;
  old_value: string;
  new_value: string;
  changed_by_username: string;
  changed_at: string;
  reason: string;
  normalized_record: string; // ID of the linked record
  normalized_record_category?: string; // Optional helper (we can query or display details)
}

export const AuditHistory: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/audit-logs/');
      setLogs(res.data);
    } catch (err) {
      console.error("Failed to load audit history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Organization Audit Trail</h1>
        <p className="text-slate-400 mt-1">
          Chronological record of manual overrides, quantity adjustments, and regulatory state locks.
        </p>
      </div>

      {/* Audit History Container */}
      <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
        <h2 className="text-lg font-bold text-white flex items-center space-x-2">
          <History className="w-5 h-5 text-emerald-400" />
          <span>System Action History Logs</span>
        </h2>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <RefreshCw className="animate-spin w-6 h-6 mr-3 text-emerald-400" />
            <span>Retrieving audit database...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase font-semibold pb-3 bg-[#0a0f1d]">
                  <th className="py-4 px-6">Timestamp</th>
                  <th className="py-4 px-6">Field Changed</th>
                  <th className="py-4 px-6">Original Value</th>
                  <th className="py-4 px-6">New Value</th>
                  <th className="py-4 px-6">User</th>
                  <th className="py-4 px-6">Reason / Details</th>
                  <th className="py-4 px-6 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {logs.map((log) => (
                  <tr key={log.id} className="text-slate-300 hover:bg-slate-900/20">
                    {/* Timestamp */}
                    <td className="py-4 px-6 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(log.changed_at).toLocaleString()}
                    </td>

                    {/* Field */}
                    <td className="py-4 px-6 font-semibold text-slate-400 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-xs font-mono border ${
                        log.field_changed === 'normalized_quantity' 
                          ? 'bg-amber-500/5 text-amber-400 border-amber-500/10' 
                          : 'bg-emerald-500/5 text-emerald-400 border-emerald-500/10'
                      }`}>
                        {log.field_changed}
                      </span>
                    </td>

                    {/* Old Value */}
                    <td className="py-4 px-6 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {log.old_value || <span className="text-slate-700 italic">null</span>}
                    </td>

                    {/* New Value */}
                    <td className="py-4 px-6 font-mono text-xs text-emerald-400 font-semibold whitespace-nowrap">
                      {log.new_value}
                    </td>

                    {/* User */}
                    <td className="py-4 px-6 font-semibold text-slate-200 whitespace-nowrap">
                      {log.changed_by_username}
                    </td>

                    {/* Reason */}
                    <td className="py-4 px-6 text-xs text-slate-400 max-w-xs truncate" title={log.reason}>
                      {log.reason}
                    </td>

                    {/* Inspect Link */}
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      {log.normalized_record ? (
                        <Link
                          to={`/records/${log.normalized_record}`}
                          className="inline-flex items-center space-x-1 text-emerald-400 hover:text-emerald-300 font-semibold"
                        >
                          <Eye className="w-4 h-4" />
                          <span>View</span>
                        </Link>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No system-wide manual adjustments have been recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
