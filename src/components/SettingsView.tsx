"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Database, Layers, RotateCcw, Settings } from "lucide-react";
import { API_BASE } from "@/lib/api";

interface SettingsViewProps {
  is3D: boolean;
  onToggle3D: () => void;
  onResetFilters: () => void;
}

export default function SettingsView({ is3D, onToggle3D, onResetFilters }: SettingsViewProps) {
  const [health, setHealth] = useState<{ status: string; orders: number; incidents: number; claims: number } | null>(
    null
  );

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  return (
    <section className="glass-3d-card rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            Workspace & Visualization Settings
          </h2>
          <p className="text-xs text-slate-400">Configure 3D WebGL rendering, filters, and backend connection</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#040806]/85 border border-emerald-500/20 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-white">Visualization Mode</span>
            <Layers className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xs text-slate-400 mb-3">
            Switch between interactive 3D WebGL / ECharts GL charts and flat 2D charts.
          </p>
          <button
            type="button"
            onClick={onToggle3D}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold emerald-glow-btn text-slate-950"
          >
            Current: {is3D ? "3D Spatial Mode" : "2D Flat Mode"} (Toggle)
          </button>
        </div>

        <div className="rounded-xl bg-[#040806]/85 border border-emerald-500/20 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-white">Database Health</span>
            <Database className="w-4 h-4 text-emerald-400" />
          </div>
          {health ? (
            <div className="space-y-1 text-xs text-slate-300">
              <div className="flex items-center gap-1 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected ({API_BASE})
              </div>
              <div>Orders: {health.orders.toLocaleString()}</div>
              <div>Serial Incidents: {health.incidents.toLocaleString()}</div>
              <div>Damage Claims: {health.claims.toLocaleString()}</div>
            </div>
          ) : (
            <p className="text-xs text-rose-300">Backend unreachable at {API_BASE}</p>
          )}
        </div>

        <div className="rounded-xl bg-[#040806]/85 border border-emerald-500/20 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-white">Filter State</span>
            <RotateCcw className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xs text-slate-400 mb-3">
            Reset all active date, category, status, carrier, and region filters back to defaults.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
          >
            Reset All Dashboard Filters
          </button>
        </div>
      </div>
    </section>
  );
}
