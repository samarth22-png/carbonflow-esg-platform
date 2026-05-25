import React, { useEffect, useState } from 'react';
import { api } from '../context/AuthContext';
import { 
  Leaf, 
  AlertTriangle, 
  CheckCircle2, 
  FileWarning, 
  TrendingUp, 
  Info,
  Layers,
  ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface RecordItem {
  id: string;
  scope: 'scope_1' | 'scope_2' | 'scope_3';
  category: string;
  co2e_emissions_kg: string;
  review_status: 'pending' | 'approved' | 'rejected' | 'locked';
  has_anomaly: boolean;
}

interface BatchItem {
  id: string;
  filename: string;
  uploaded_at: string;
  status: string;
  total_records: number;
  failed_records: number;
}

export const Dashboard: React.FC = () => {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [recordsRes, batchesRes] = await Promise.all([
          api.get('/api/records/'),
          api.get('/api/uploads/')
        ]);
        setRecords(recordsRes.data);
        setBatches(batchesRes.data);
      } catch (err) {
        console.error("Failed to load dashboard metrics:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] text-slate-400">
        <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full mr-3"></div>
        <span>Loading ESG metrics...</span>
      </div>
    );
  }

  // 1. Calculate emission totals
  let verifiedCO2e = 0; // approved or locked
  let pendingCO2e = 0; // pending
  let scope1 = 0;
  let scope2 = 0;
  let scope3 = 0;
  let anomalyCount = 0;

  records.forEach((rec) => {
    const co2e = parseFloat(rec.co2e_emissions_kg) || 0;
    
    if (rec.review_status === 'approved' || rec.review_status === 'locked') {
      verifiedCO2e += co2e;
    } else if (rec.review_status === 'pending') {
      pendingCO2e += co2e;
    }

    if (rec.scope === 'scope_1') scope1 += co2e;
    else if (rec.scope === 'scope_2') scope2 += co2e;
    else if (rec.scope === 'scope_3') scope3 += co2e;

    if (rec.has_anomaly && rec.review_status === 'pending') {
      anomalyCount++;
    }
  });

  const totalCO2e = verifiedCO2e + pendingCO2e;
  const verifiedPercentage = totalCO2e > 0 ? (verifiedCO2e / totalCO2e) * 100 : 0;

  // Calculate failed records in active batches
  const structuralFailures = batches.reduce((acc, batch) => acc + batch.failed_records, 0);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">ESG Analyst Overview</h1>
        <p className="text-slate-400 mt-1">Activity logs and verified carbon computations</p>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Verified Emissions */}
        <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 flex items-start justify-between">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Verified Emissions
            </span>
            <div className="text-3xl font-bold text-white">
              {(verifiedCO2e / 1000).toFixed(2)} <span className="text-lg font-medium text-slate-400">t CO2e</span>
            </div>
            <span className="text-xs text-emerald-400 flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
              <span>Approved / Locked records</span>
            </span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
            <Leaf className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Approval */}
        <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 flex items-start justify-between">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Pending Validation
            </span>
            <div className="text-3xl font-bold text-white">
              {(pendingCO2e / 1000).toFixed(2)} <span className="text-lg font-medium text-slate-400">t CO2e</span>
            </div>
            <span className="text-xs text-amber-400 flex items-center space-x-1">
              <TrendingUp className="w-3.5 h-3.5 inline mr-1" />
              <span>Awaiting analyst approval</span>
            </span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
            <Info className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Anomalies */}
        <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 flex items-start justify-between">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Active Anomalies
            </span>
            <div className="text-3xl font-bold text-white">
              {anomalyCount} <span className="text-sm font-medium text-slate-400">spikes / issues</span>
            </div>
            <span className="text-xs text-rose-400 flex items-center space-x-1">
              <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
              <span>Require reason adjustment</span>
            </span>
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
            anomalyCount > 0 ? 'bg-rose-500/10 text-rose-400' : 'bg-slate-800 text-slate-500'
          }`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Ingestion Errors */}
        <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 flex items-start justify-between">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Structural Failures
            </span>
            <div className="text-3xl font-bold text-white">
              {structuralFailures} <span className="text-sm font-medium text-slate-400">failed rows</span>
            </div>
            <span className="text-xs text-slate-500 flex items-center space-x-1">
              <FileWarning className="w-3.5 h-3.5 inline mr-1" />
              <span>Rejected during file import</span>
            </span>
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
            structuralFailures > 0 ? 'bg-indigo-500/10 text-indigo-400' : 'bg-slate-800 text-slate-500'
          }`}>
            <FileWarning className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Verified Ratio Bar */}
      <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-300">Auditable Data Trust Ratio</span>
          <span className="font-bold text-emerald-400">{verifiedPercentage.toFixed(1)}% Verified</span>
        </div>
        <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-emerald-500 transition-all duration-500" 
            style={{ width: `${verifiedPercentage}%` }} 
          />
        </div>
        <p className="text-xs text-slate-400">
          This indicator measures the percentage of total parsed carbon footprint that has been verified, 
          approved, or permanently locked from adjustments.
        </p>
      </div>

      {/* Main section: Scope breakdown + Ingestion logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Scope Breakdown */}
        <div className="lg:col-span-1 p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
          <div className="flex items-center space-x-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            <h2 className="font-bold text-lg text-white">Emissions by Scope</h2>
          </div>
          
          <div className="space-y-4">
            {/* Scope 1 */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Scope 1 (Direct Fuels)</span>
                <span className="font-semibold text-slate-200">{(scope1 / 1000).toFixed(2)} t CO2e</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-600" 
                  style={{ width: `${totalCO2e > 0 ? (scope1 / totalCO2e) * 100 : 0}%` }} 
                />
              </div>
            </div>

            {/* Scope 2 */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Scope 2 (Electricity)</span>
                <span className="font-semibold text-slate-200">{(scope2 / 1000).toFixed(2)} t CO2e</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-400" 
                  style={{ width: `${totalCO2e > 0 ? (scope2 / totalCO2e) * 100 : 0}%` }} 
                />
              </div>
            </div>

            {/* Scope 3 */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Scope 3 (Travel / Supply Chain)</span>
                <span className="font-semibold text-slate-200">{(scope3 / 1000).toFixed(2)} t CO2e</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-teal-500" 
                  style={{ width: `${totalCO2e > 0 ? (scope3 / totalCO2e) * 100 : 0}%` }} 
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Aggregated over {records.length} records</span>
            <Link to="/records" className="text-emerald-400 hover:text-emerald-300 flex items-center">
              <span>View Records</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>

        {/* Recent Ingestions */}
        <div className="lg:col-span-2 p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
          <h2 className="font-bold text-lg text-white">Recent Ingestion Batches</h2>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase font-semibold">
                  <th className="pb-3">Filename</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3 text-center">Status</th>
                  <th className="pb-3 text-right">Rows Succeeded</th>
                  <th className="pb-3 text-right text-rose-400">Rows Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {batches.slice(0, 5).map((batch) => (
                  <tr key={batch.id} className="text-slate-300 hover:bg-slate-900/40">
                    <td className="py-4 font-semibold text-slate-200">{batch.filename}</td>
                    <td className="py-4 text-xs text-slate-400">
                      {new Date(batch.uploaded_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${
                        batch.status === 'processed'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                      }`}>
                        {batch.status}
                      </span>
                    </td>
                    <td className="py-4 text-right">{batch.total_records - batch.failed_records}</td>
                    <td className={`py-4 text-right font-bold ${
                      batch.failed_records > 0 ? 'text-rose-400' : 'text-slate-500'
                    }`}>
                      {batch.failed_records}
                    </td>
                  </tr>
                ))}
                {batches.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No CSV upload batches processed yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          <div className="pt-2 flex justify-end">
            <Link to="/upload" className="text-emerald-400 hover:text-emerald-300 text-xs font-semibold flex items-center">
              <span>Import New File</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
};
