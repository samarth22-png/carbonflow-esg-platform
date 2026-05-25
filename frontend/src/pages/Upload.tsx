import React, { useEffect, useState } from 'react';
import { api } from '../context/AuthContext';
import { UploadCloud, FileText, CheckCircle2, AlertOctagon, RefreshCw } from 'lucide-react';

interface DataSource {
  id: string;
  name: string;
  source_type: string;
  source_type_display: string;
}

interface UploadResult {
  id: string;
  filename: string;
  status: string;
  total_records: number;
  validated_records: number;
  failed_records: number;
  error_summary: string;
}

export const Upload: React.FC = () => {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [selectedSource, setSelectedSource] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingSources, setLoadingSources] = useState(true);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // templates to help users copy-paste sample data
  const templates = {
    sap_fuel: `Buchungskreis,Werk,Materialgruppe,Kraftstofftyp,Menge,Einheit,Buchungsdatum
GIC-01,Werk A,Stationary Combustion,Diesel,1800,Liters,2026-05-10
GIC-01,Werk B,Stationary Combustion,Benzin,"420,5",L,12.05.2026
GIC-01,Werk A,Stationary Combustion,Diesel,250,Gallons,2026-05-14
GIC-01,Werk B,Stationary Combustion,Erdgas,-50,L,2026-05-18
GIC-01,Werk A,Stationary Combustion,Diesel,1200,L,INVALID_DATE`,
    
    utility_electricity: `Meter ID,Billing Start Date,Billing End Date,Consumption,Unit
M-8890,2026-05-01,2026-05-31,14200,kWh
M-8890,2026-06-01,2026-06-30,45000,kWh
M-8890,2026-07-01,2026-07-31,13.8,MWh
M-9912,2026-05-01,2026-05-31,,kWh`,
    
    corporate_travel: `Employee ID,Travel Date,Expense Type,Departure Airport,Destination Airport,Distance,Distance Unit
EMP-102,2026-05-01,Flight,JFK,LHR,0,
EMP-102,2026-05-03,Taxi,,,450,km
EMP-205,2026-05-04,Flight,SFO,CDG,0,
EMP-205,2026-05-05,Taxi,,,150,Miles`
  };

  useEffect(() => {
    const fetchSources = async () => {
      try {
        const res = await api.get('/api/datasources/');
        setSources(res.data);
        if (res.data.length > 0) {
          setSelectedSource(res.data[0].id);
        }
      } catch (err) {
        console.error("Failed to load datasources:", err);
        setError("Could not retrieve configured data sources.");
      } finally {
        setLoadingSources(false);
      }
    };
    fetchSources();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setResult(null);
      setError(null);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSource || !file) {
      setError("Please select a data source and provide a CSV file.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('data_source', selectedSource);
    formData.append('file', file);

    try {
      const res = await api.post('/api/uploads/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setResult(res.data);
      setFile(null);
      // Reset file input
      const fileInput = document.getElementById('csv-file-input') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || "An error occurred during file upload.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">ESG Ingestion Center</h1>
        <p className="text-slate-400 mt-1">Upload flat-file exports to trigger normalization, conversion, and carbon audits.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Upload Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center space-x-2">
              <UploadCloud className="w-5 h-5 text-emerald-400" />
              <span>Import Sustainability Export</span>
            </h2>

            {error && (
              <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-sm text-rose-200">
                {error}
              </div>
            )}

            {loadingSources ? (
              <div className="flex items-center text-slate-400 text-sm">
                <RefreshCw className="animate-spin w-4 h-4 mr-2" />
                <span>Retrieving data feeds...</span>
              </div>
            ) : (
              <form onSubmit={handleUpload} className="space-y-6">
                {/* Select feed */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Target Data Feed / System
                  </label>
                  <select
                    value={selectedSource}
                    onChange={(e) => setSelectedSource(e.target.value)}
                    className="w-full px-4 py-3 bg-[#0c111d] border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-white outline-none text-sm transition-all"
                  >
                    {sources.map((s: DataSource) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.source_type_display})
                      </option>
                    ))}
                  </select>
                </div>

                {/* File Dropzone */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    CSV Activity Log File
                  </label>
                  <div className="border-2 border-dashed border-slate-800 hover:border-emerald-500/40 bg-[#0c111d] rounded-xl p-8 text-center transition-all relative">
                    <input
                      id="csv-file-input"
                      type="file"
                      accept=".csv"
                      onChange={handleFileChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      required
                    />
                    <UploadCloud className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                    {file ? (
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-white">{file.name}</p>
                        <p className="text-xs text-slate-400">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-sm text-slate-300 font-semibold">
                          Click to select or drag and drop your file here
                        </p>
                        <p className="text-xs text-slate-500">Only .csv files are supported</p>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !file}
                  className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:opacity-50 text-slate-900 font-bold rounded-xl text-sm transition-all flex items-center justify-center space-x-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="animate-spin w-4 h-4 mr-2" />
                      <span>Ingesting, normalizing and calculating carbon...</span>
                    </>
                  ) : (
                    <span>Process File Ingestion</span>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Upload Ingestion Results Panel */}
          {result && (
            <div className={`p-6 rounded-xl border ${
              result.failed_records > 0 
                ? 'bg-amber-500/5 border-amber-500/20' 
                : 'bg-emerald-500/5 border-emerald-500/20'
            } space-y-4`}>
              <div className="flex items-center space-x-2">
                {result.failed_records > 0 ? (
                  <AlertOctagon className="w-6 h-6 text-amber-400" />
                ) : (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                )}
                <h3 className="font-bold text-lg text-white">
                  Ingestion Complete: {result.status === 'processed' ? 'Processed' : 'Failed'}
                </h3>
              </div>

              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-4 bg-slate-900/60 rounded-lg border border-slate-800/80">
                  <div className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Rows</div>
                  <div className="text-2xl font-bold text-white mt-1">{result.total_records}</div>
                </div>
                <div className="p-4 bg-[#0a1b15] rounded-lg border border-emerald-950">
                  <div className="text-emerald-500 text-xs font-semibold uppercase tracking-wider">Validated & Saved</div>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">{result.validated_records}</div>
                </div>
                <div className="p-4 bg-[#1b0d0f] rounded-lg border border-rose-950">
                  <div className="text-rose-500 text-xs font-semibold uppercase tracking-wider text-rose-400">Failed / Rejected</div>
                  <div className="text-2xl font-bold text-rose-400 mt-1">{result.failed_records}</div>
                </div>
              </div>

              {result.error_summary && (
                <div className="p-3 bg-[#111] border border-slate-800 rounded-lg text-xs font-mono text-amber-200">
                  <span className="font-semibold block mb-1">Processing Notes:</span>
                  {result.error_summary}
                </div>
              )}

              <div className="pt-2 text-xs text-slate-400">
                All successfully validated rows are now normalized to metric standards and available in the{' '}
                <a href="/records" className="text-emerald-400 font-semibold hover:underline">
                  Records Review
                </a>{' '}
                panel. Failed rows are saved as raw failures for analyst diagnostics.
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Template Helper */}
        <div className="space-y-6">
          <div className="p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>Flat-File Schema Templates</span>
            </h3>
            
            <p className="text-xs text-slate-400">
              Download or copy these templates to generate test files. The ingestion engine is configured to 
              automatically translate headers and normalize varying formats.
            </p>

            <div className="space-y-4 text-xs">
              {/* SAP Fuel */}
              <div className="space-y-1">
                <div className="font-semibold text-slate-200 flex justify-between">
                  <span>SAP Fuel & Procurement (German)</span>
                  <span className="text-emerald-400 text-[10px]">Scope 1</span>
                </div>
                <pre className="p-2.5 bg-slate-900 rounded-lg overflow-x-auto text-[10px] font-mono text-slate-400 select-all border border-slate-800">
                  {templates.sap_fuel}
                </pre>
              </div>

              {/* Utility Grid */}
              <div className="space-y-1">
                <div className="font-semibold text-slate-200 flex justify-between">
                  <span>Electricity Bill Export</span>
                  <span className="text-emerald-400 text-[10px]">Scope 2</span>
                </div>
                <pre className="p-2.5 bg-slate-900 rounded-lg overflow-x-auto text-[10px] font-mono text-slate-400 select-all border border-slate-800">
                  {templates.utility_electricity}
                </pre>
              </div>

              {/* Corporate Travel */}
              <div className="space-y-1">
                <div className="font-semibold text-slate-200 flex justify-between">
                  <span>Concur Travel Log</span>
                  <span className="text-emerald-400 text-[10px]">Scope 3</span>
                </div>
                <pre className="p-2.5 bg-slate-900 rounded-lg overflow-x-auto text-[10px] font-mono text-slate-400 select-all border border-slate-800">
                  {templates.corporate_travel}
                </pre>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
