import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Database, RefreshCw, ExternalLink, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SupabaseProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await base44.functions.invoke('getSupabaseProjects', {});
      setProjects(res.data?.projects || []);
    } catch (e) {
      setError(e.message || 'Failed to fetch projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <Database className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Supabase Projects</h1>
              <p className="text-xs text-slate-400">Workspace database projects</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchProjects}
            disabled={loading}
            className="gap-2 border-white/10 text-slate-300 hover:text-white"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* States */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
            <span className="ml-2 text-slate-400 text-sm">Loading projects...</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {!loading && !error && projects.length === 0 && (
          <div className="text-center py-20 text-slate-500">No active projects found.</div>
        )}

        {/* Project Cards */}
        {!loading && !error && projects.length > 0 && (
          <div className="grid gap-4">
            {projects.map(project => (
              <div
                key={project.id}
                className="rounded-2xl border border-white/10 bg-card p-5 flex items-start justify-between gap-4 hover:border-emerald-500/30 transition-colors"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-semibold text-white truncate">{project.name}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                      project.status?.includes('ACTIVE') 
                        ? 'bg-emerald-500/15 text-emerald-400' 
                        : 'bg-slate-500/15 text-slate-400'
                    }`}>
                      {project.status?.replace(/_/g, ' ') || 'Unknown'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1 text-xs text-slate-400">
                    <div><span className="text-slate-600">Ref: </span><span className="font-mono text-slate-300">{project.ref}</span></div>
                    <div><span className="text-slate-600">Region: </span><span className="text-slate-300">{project.region}</span></div>
                    <div><span className="text-slate-600">Org: </span><span className="text-slate-300">{project.organization_id}</span></div>
                    {project.created_at && (
                      <div><span className="text-slate-600">Created: </span><span className="text-slate-300">{new Date(project.created_at).toLocaleDateString()}</span></div>
                    )}
                    {project.database?.version && (
                      <div><span className="text-slate-600">Postgres: </span><span className="text-slate-300">{project.database.version}</span></div>
                    )}
                  </div>
                </div>
                <a
                  href={`https://supabase.com/dashboard/project/${project.ref}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-400 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && projects.length > 0 && (
          <p className="text-xs text-slate-600 text-center">{projects.length} project{projects.length !== 1 ? 's' : ''} found</p>
        )}
      </div>
    </div>
  );
}