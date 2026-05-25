import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, useAuth } from '../context/AuthContext';
import { 
  ArrowLeft, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Lock, 
  History, 
  Database, 
  Edit3, 
  ShieldAlert
} from 'lucide-react';

interface AuditLog {
  id: string;
  field_changed: string;
  old_value: string;
  new_value: string;
  changed_by_username: string;
  changed_at: string;
  reason: string;
}

interface RecordDetailData {
  id: string;
  scope: string;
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
  anomaly_details: Record<string, string>;
  data_source_name: string;
  data_source_type: string;
  raw_payload: Record<string, string>;
  raw_record_errors: string[];
  raw_record_status: string;
  audit_logs: AuditLog[];
}

export const RecordDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  
  const [record, setRecord] = useState<RecordDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Edit form state
  const [editMode, setEditMode] = useState(false);
  const [newQty, setNewQty] = useState('');
  const [editReason, setEditReason] = useState('');
  
  // Review action state
  const [reviewReason, setReviewReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchRecord = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/records/${id}/`);
      setRecord(res.data);
      setNewQty(res.data.normalized_quantity);
    } catch (err: any) {
      console.error(err);
      setError("Failed to load emission record details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecord();
  }, [id]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQty || !editReason.trim()) {
      setError("Both a new quantity and modification reason are required to adjust audit logs.");
      return;
    }

    setProcessing(true);
    setError(null);
    setSuccessMsg(null);

    try {
      await api.put(`/api/records/${id}/`, {
        normalized_quantity: newQty,
        reason: editReason
      });
      setSuccessMsg("Emission quantity adjusted. Carbon footprint recalculated.");
      setEditMode(false);
      setEditReason('');
      await fetchRecord();
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || "Failed to save record modifications.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReviewAction = async (actionType: 'approve' | 'reject' | 'lock') => {
    if (actionType === 'reject' && !reviewReason.trim()) {
      setError("A rejection reason is mandatory to reject audit records.");
      return;
    }

    setProcessing(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload: any = {};
      if (reviewReason) payload.reason = reviewReason;

      await api.post(`/api/records/${id}/${actionType}/`, payload);
      setSuccessMsg(`Record status updated to '${actionType}d'.`);
      setReviewReason('');
      await fetchRecord();
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || `Failed to perform review action '${actionType}'.`);
    } finally {
      setProcessing(false);
    }
  };



  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] text-slate-400">
        <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full mr-3"></div>
        <span>Retrieving audit trail...</span>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="p-6 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-200">
        Record not found or access restricted.
      </div>
    );
  }

  const isLocked = record.review_status === 'locked';

  return (
    <div className="space-y-8">
      {/* Back link */}
      <Link 
        to="/records" 
        className="inline-flex items-center space-x-2 text-sm text-slate-400 hover:text-emerald-400 transition-all"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Records Review</span>
      </Link>

      {/* Header card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between p-6 bg-[#0f172a] rounded-xl border border-slate-800 gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10">
              {record.scope.replace('_', ' ')}
            </span>
            <span className="text-slate-500 text-xs">•</span>
            <span className="text-xs text-slate-400 font-semibold">{record.data_source_name}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight mt-1">{record.category}</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Facility / Location: <span className="font-mono text-slate-200">{record.facility_or_plant || 'N/A'}</span>
          </p>
        </div>

        {/* Global status message */}
        <div className="flex flex-col items-end">
          <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-1">Audit State</span>
          <div className="flex items-center space-x-2">
            {record.review_status === 'locked' && <Lock className="w-4 h-4 text-indigo-400" />}
            <span className={`px-3 py-1 rounded-full font-bold text-sm border uppercase ${
              record.review_status === 'locked' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
              record.review_status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
              record.review_status === 'rejected' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
              'bg-amber-500/10 text-amber-400 border-amber-500/20'
            }`}>
              {record.review_status}
            </span>
          </div>
        </div>
      </div>

      {/* Success/Error Alerts */}
      {successMsg && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-sm text-emerald-300">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Main Grid split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Traceability & Audit Logs */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Anomaly banner if present */}
          {record.has_anomaly && record.review_status === 'pending' && (
            <div className="p-6 bg-rose-500/5 border border-rose-500/20 rounded-xl space-y-2">
              <div className="flex items-center space-x-2 text-rose-400 font-bold">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
                <span>Validation Anomaly Flagged</span>
              </div>
              <ul className="list-disc pl-5 text-sm text-rose-200 space-y-1">
                {Object.values(record.anomaly_details).map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Traceability Payload */}
          <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center space-x-2">
              <Database className="w-5 h-5 text-emerald-400" />
              <span>Source of Truth Payload (Immutable)</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#0c111d] p-4 rounded-xl border border-slate-800 font-mono text-xs">
              {Object.entries(record.raw_payload).map(([key, val]) => (
                <div key={key} className="flex justify-between py-1.5 border-b border-slate-800/40 last:border-0 px-2">
                  <span className="text-slate-500 select-none">{key}:</span>
                  <span className="text-slate-200 select-all font-semibold">{val || '""'}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Edit History Table */}
          <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center space-x-2">
              <History className="w-5 h-5 text-emerald-400" />
              <span>Record Audit Log History</span>
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500 uppercase font-semibold pb-3">
                    <th className="pb-3 pr-4">Timestamp</th>
                    <th className="pb-3 px-4">Field</th>
                    <th className="pb-3 px-4">Original Value</th>
                    <th className="pb-3 px-4">Updated Value</th>
                    <th className="pb-3 px-4">User</th>
                    <th className="pb-3 pl-4">Reason / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {record.audit_logs.map((log) => (
                    <tr key={log.id} className="text-slate-300 hover:bg-slate-900/10">
                      <td className="py-3 pr-4 text-slate-500 whitespace-nowrap">
                        {new Date(log.changed_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-400 whitespace-nowrap">{log.field_changed}</td>
                      <td className="py-3 px-4 font-mono text-[10px] text-slate-500 whitespace-nowrap">{log.old_value}</td>
                      <td className="py-3 px-4 font-mono text-[10px] text-emerald-400 font-semibold whitespace-nowrap">{log.new_value}</td>
                      <td className="py-3 px-4 font-semibold whitespace-nowrap">{log.changed_by_username}</td>
                      <td className="py-3 pl-4 text-slate-400">{log.reason}</td>
                    </tr>
                  ))}
                  {record.audit_logs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        No manual adjustments have been recorded for this activity log.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Actions panel */}
        <div className="space-y-6">
          {/* Carbon Footprint details Card */}
          <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-4">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Carbon Math Breakdown
            </h3>
            <div className="text-4xl font-extrabold text-white font-mono">
              {parseFloat(record.co2e_emissions_kg).toLocaleString(undefined, {maximumFractionDigits: 2})}{' '}
              <span className="text-lg font-medium text-slate-500">kg CO2e</span>
            </div>
            
            <div className="pt-4 border-t border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Original quantity:</span>
                <span className="font-mono text-slate-300">
                  {parseFloat(record.original_quantity).toLocaleString()}{' '}
                  {record.original_unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Normalized quantity:</span>
                <span className="font-mono text-emerald-400 font-semibold">
                  {parseFloat(record.normalized_quantity).toLocaleString()}{' '}
                  {record.normalized_unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Activity Period:</span>
                <span className="text-slate-300">
                  {new Date(record.activity_start_date).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3 flex items-center space-x-2">
              <Edit3 className="w-4 h-4 text-emerald-400" />
              <span>Adjustment Controls</span>
            </h3>

            {isLocked ? (
              <div className="p-4 bg-slate-900 rounded-xl text-xs text-slate-500 flex items-start space-x-2">
                <Lock className="w-4.5 h-4.5 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  This record is Locked. Locked records represent submitted regulatory reports and cannot be adjusted, 
                  approved, or rejected.
                </span>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* 1. Edit Quantity Mode toggle */}
                {!editMode ? (
                  <button
                    onClick={() => setEditMode(true)}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg text-xs transition-all border border-slate-700"
                  >
                    Adjust Normalized Quantity
                  </button>
                ) : (
                  <form onSubmit={handleEditSubmit} className="space-y-4 p-4 bg-[#0a101f] border border-slate-800 rounded-xl">
                    <h4 className="text-xs font-bold text-emerald-400 uppercase">Adjust Activity Quantity</h4>
                    
                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-400">
                        Normalized Quantity ({record.normalized_unit})
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={newQty}
                        onChange={(e) => setNewQty(e.target.value)}
                        placeholder="Enter adjustment"
                        className="w-full px-3 py-2 bg-[#0c111d] border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-lg text-white font-mono text-xs outline-none transition-all"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-400">
                        Reason for Modification
                      </label>
                      <textarea
                        value={editReason}
                        onChange={(e) => setEditReason(e.target.value)}
                        placeholder="Provide details for why quantity is changed (e.g. meter correction, travel distance recalculation)..."
                        className="w-full h-20 px-3 py-2 bg-[#0c111d] border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-lg text-white text-xs outline-none resize-none transition-all"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg text-[10px] transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={processing}
                        className="py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-bold rounded-lg text-[10px] transition-all"
                      >
                        Save Adjustment
                      </button>
                    </div>
                  </form>
                )}

                {/* 2. Review actions form */}
                <div className="space-y-3 pt-4 border-t border-slate-800/80">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Review Actions Reason / Notes
                  </label>
                  <textarea
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    placeholder="Enter review decision notes (mandatory for rejection, optional for approval/lock)..."
                    className="w-full h-16 px-3 py-2 bg-[#0c111d] border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-lg text-white text-xs outline-none resize-none transition-all"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleReviewAction('approve')}
                      disabled={processing}
                      className="py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 font-bold rounded-lg text-xs transition-all border border-emerald-500/20 flex items-center justify-center space-x-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>

                    <button
                      onClick={() => handleReviewAction('reject')}
                      disabled={processing}
                      className="py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 font-bold rounded-lg text-xs transition-all border border-rose-500/20 flex items-center justify-center space-x-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                {/* 3. Locking action (Admin only) */}
                <div className="pt-4 border-t border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold">Regulatory Lock (Admin)</span>
                    {user?.role !== 'admin' && (
                      <span className="text-[10px] text-amber-500 font-medium flex items-center space-x-1">
                        <ShieldAlert className="w-3 h-3" />
                        <span>Requires Admin Role</span>
                      </span>
                    )}
                  </div>
                  
                  <button
                    onClick={() => handleReviewAction('lock')}
                    disabled={processing || user?.role !== 'admin' || record.review_status !== 'approved'}
                    className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:opacity-50 text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center space-x-1.5 shadow-md shadow-indigo-500/10"
                    title={record.review_status !== 'approved' ? "Record must be Approved before locking." : "Lock record permanently"}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Emission Record</span>
                  </button>
                </div>

              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
