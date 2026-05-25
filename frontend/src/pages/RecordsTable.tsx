import React, { useEffect, useState } from 'react';
import { api } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { 
  Search, 
  Filter, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Lock, 
  HelpCircle,
  Eye,
  RefreshCw
} from 'lucide-react';

interface Record {
  id: string;
  scope: 'scope_1' | 'scope_2' | 'scope_3';
  category: string;
  facility_or_plant: string;
  activity_start_date: string;
  activity_end_date: string;
  original_quantity: string;
  original_unit: string;
  normalized_quantity: string;
  normalized_unit: string;
  co2e_emissions_kg: string;
  review_status: 'pending' | 'approved' | 'rejected' | 'locked';
  has_anomaly: boolean;
  data_source_name: string;
}

interface DataSource {
  id: string;
  name: string;
}

export const RecordsTable: React.FC = () => {
  const [records, setRecords] = useState<Record[]>([]);
  const [sources, setSources] = useState<DataSource[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState('');
  const [status, setStatus] = useState('');
  const [anomaly, setAnomaly] = useState('');
  const [sourceId, setSourceId] = useState('');

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (scope) params.scope = scope;
      if (status) params.review_status = status;
      if (anomaly) params.has_anomaly = anomaly;
      if (sourceId) params.data_source = sourceId;

      const [recordsRes, sourcesRes] = await Promise.all([
        api.get('/api/records/', { params }),
        api.get('/api/datasources/')
      ]);
      setRecords(recordsRes.data);
      setSources(sourcesRes.data);
    } catch (err) {
      console.error("Failed to fetch ESG records:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [scope, status, anomaly, sourceId]); // Re-fetch on filter change

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRecords();
  };

  // Status Badge Helper
  const getStatusBadge = (reviewStatus: string) => {
    switch (reviewStatus) {
      case 'locked':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Lock className="w-3 h-3 mr-1" />
            Locked
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle className="w-3 h-3 mr-1" />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <HelpCircle className="w-3 h-3 mr-1" />
            Pending Review
          </span>
        );
    }
  };

  // Scope Badge Helper
  const getScopeBadge = (recScope: string) => {
    switch (recScope) {
      case 'scope_1':
        return <span className="text-emerald-400 font-semibold bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10 text-xs">Scope 1</span>;
      case 'scope_2':
        return <span className="text-sky-400 font-semibold bg-sky-500/5 px-2 py-0.5 rounded border border-sky-500/10 text-xs">Scope 2</span>;
      default:
        return <span className="text-teal-400 font-semibold bg-teal-500/5 px-2 py-0.5 rounded border border-teal-500/10 text-xs">Scope 3</span>;
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Sustainability Records</h1>
        <p className="text-slate-400 mt-1">Audit, edit, and approve activities mapped to international greenhouse gas protocols.</p>
      </div>

      {/* Filter and Search Bar Container */}
      <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-4 items-center">
          {/* Search bar */}
          <div className="relative flex-1 w-full">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by category, plant code, meter ID, or employee ID..."
              className="w-full pl-9 pr-4 py-2.5 bg-[#0c111d] border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-lg text-white placeholder-slate-500 outline-none text-sm transition-all"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm font-semibold transition-all shrink-0 w-full md:w-auto"
          >
            Apply Search
          </button>
        </form>

        {/* Multi Filters Row */}
        <div className="flex flex-wrap items-center gap-4 pt-2 text-xs border-t border-slate-800/60">
          <div className="flex items-center space-x-1.5 text-slate-400">
            <Filter className="w-4.5 h-4.5 text-slate-500" />
            <span>Filter by:</span>
          </div>

          {/* Feed Filter */}
          <select
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="px-3 py-2 bg-[#0c111d] border border-slate-700 rounded-lg text-slate-300 outline-none hover:border-slate-600 focus:border-emerald-500 transition-all"
          >
            <option value="">All Sources / Feeds</option>
            {sources.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          {/* Scope Filter */}
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="px-3 py-2 bg-[#0c111d] border border-slate-700 rounded-lg text-slate-300 outline-none hover:border-slate-600 focus:border-emerald-500 transition-all"
          >
            <option value="">All Scopes</option>
            <option value="scope_1">Scope 1 (Direct)</option>
            <option value="scope_2">Scope 2 (Indirect)</option>
            <option value="scope_3">Scope 3 (Travel)</option>
          </select>

          {/* Review Status Filter */}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 bg-[#0c111d] border border-slate-700 rounded-lg text-slate-300 outline-none hover:border-slate-600 focus:border-emerald-500 transition-all"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="locked">Locked</option>
          </select>

          {/* Anomaly Filter */}
          <select
            value={anomaly}
            onChange={(e) => setAnomaly(e.target.value)}
            className="px-3 py-2 bg-[#0c111d] border border-slate-700 rounded-lg text-slate-300 outline-none hover:border-slate-600 focus:border-emerald-500 transition-all"
          >
            <option value="">Anomaly State</option>
            <option value="true">Anomalous Spikes Only</option>
            <option value="false">Standard Quantities Only</option>
          </select>

          {/* Reset Filters button */}
          {(search || scope || status || anomaly || sourceId) && (
            <button
              onClick={() => {
                setSearch('');
                setScope('');
                setStatus('');
                setAnomaly('');
                setSourceId('');
              }}
              className="text-emerald-400 hover:text-emerald-300 font-semibold ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-[#0f172a] rounded-xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <RefreshCw className="animate-spin w-6 h-6 mr-3 text-emerald-400" />
            <span>Reloading record querysets...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase font-semibold bg-[#0a0f1d]">
                  <th className="py-4 px-6">Scope</th>
                  <th className="py-4 px-6">Date Range</th>
                  <th className="py-4 px-6">Category</th>
                  <th className="py-4 px-6">Facility / Code</th>
                  <th className="py-4 px-6 text-right">Raw Activity</th>
                  <th className="py-4 px-6 text-right">Normalized (Metric)</th>
                  <th className="py-4 px-6 text-right">CO2e Emissions</th>
                  <th className="py-4 px-6 text-center">Status</th>
                  <th className="py-4 px-6 text-center">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {records.map((rec) => (
                  <tr key={rec.id} className={`hover:bg-slate-900/40 text-slate-300 ${
                    rec.has_anomaly && rec.review_status === 'pending'
                      ? 'bg-rose-500/[0.02] border-l-2 border-l-rose-500'
                      : ''
                  }`}>
                    {/* Scope */}
                    <td className="py-4 px-6 whitespace-nowrap">{getScopeBadge(rec.scope)}</td>
                    
                    {/* Activity Date */}
                    <td className="py-4 px-6 text-xs text-slate-400 whitespace-nowrap">
                      {rec.activity_start_date === rec.activity_end_date ? (
                        <span>{new Date(rec.activity_start_date).toLocaleDateString()}</span>
                      ) : (
                        <span>
                          {new Date(rec.activity_start_date).toLocaleDateString()} -{' '}
                          {new Date(rec.activity_end_date).toLocaleDateString()}
                        </span>
                      )}
                    </td>

                    {/* Category */}
                    <td className="py-4 px-6 font-semibold text-white whitespace-nowrap">{rec.category}</td>
                    
                    {/* Facility */}
                    <td className="py-4 px-6 text-xs font-mono text-slate-300 whitespace-nowrap">
                      {rec.facility_or_plant || <span className="text-slate-600">—</span>}
                    </td>

                    {/* Original Qty */}
                    <td className="py-4 px-6 text-right font-mono text-xs whitespace-nowrap">
                      {parseFloat(rec.original_quantity).toLocaleString(undefined, {minimumFractionDigits: 1})}{' '}
                      <span className="text-slate-500">{rec.original_unit}</span>
                    </td>

                    {/* Normalized Qty */}
                    <td className="py-4 px-6 text-right font-mono text-xs whitespace-nowrap">
                      {parseFloat(rec.normalized_quantity).toLocaleString(undefined, {minimumFractionDigits: 1})}{' '}
                      <span className="text-slate-400 font-semibold">{rec.normalized_unit}</span>
                    </td>

                    {/* Emissions CO2e */}
                    <td className="py-4 px-6 text-right font-bold text-white whitespace-nowrap">
                      {parseFloat(rec.co2e_emissions_kg).toLocaleString(undefined, {maximumFractionDigits: 1})}{' '}
                      <span className="text-slate-500 font-medium text-xs">kg</span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-4 px-6 text-center whitespace-nowrap">{getStatusBadge(rec.review_status)}</td>

                    {/* Actions */}
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center space-x-2">
                        {rec.has_anomaly && rec.review_status === 'pending' && (
                          <span title="Anomaly Flagged" className="text-rose-400 shrink-0">
                            <AlertTriangle className="w-4.5 h-4.5 text-rose-400" />
                          </span>
                        )}
                        <Link
                          to={`/records/${rec.id}`}
                          className="p-1.5 text-slate-400 hover:text-emerald-400 bg-slate-800 hover:bg-slate-700 rounded-lg transition-all"
                          title="Open Detail and Audit Log"
                        >
                          <Eye className="w-4.5 h-4.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
                {records.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-slate-500">
                      No emission records matching active filter configurations.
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
