"use client";

import { Calendar, Filter, RotateCcw } from "lucide-react";
import type { DashboardFilters } from "@/lib/api";

interface FilterBarProps {
  filters: DashboardFilters;
  onChange: (next: DashboardFilters) => void;
  onReset: () => void;
}

const CATEGORIES = ["All", "Electronics", "Fashion", "Home", "Beauty", "Sports", "Books"];
const STATUSES = ["All", "Delivered", "Delayed", "In Transit", "Processing", "Returned", "Cancelled"];
const CARRIERS = ["All", "BlueDart", "Delhivery", "FedEx", "DHL"];
const REGIONS = ["All", "North", "South", "East", "West"];

export default function FilterBar({ filters, onChange, onReset }: FilterBarProps) {
  const applyPresetRange = (days: number | "all") => {
    if (days === "all") {
      onChange({ ...filters, start_date: "", end_date: "" });
      return;
    }
    const end = new Date("2026-12-12T00:00:00");
    const start = new Date(end);
    start.setDate(end.getDate() - days);
    onChange({
      ...filters,
      start_date: start.toISOString().slice(0, 10),
      end_date: end.toISOString().slice(0, 10),
    });
  };

  return (
    <div className="glass-3d-card rounded-2xl p-3.5 mb-4 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 mr-1">
          <Filter className="w-3.5 h-3.5" /> Filters:
        </span>

        <div className="inline-flex items-center gap-1 bg-[#040806]/90 border border-emerald-500/25 rounded-xl px-2.5 py-1 text-xs">
          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
          <select
            aria-label="Date Range"
            className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
            value={
              !filters.start_date
                ? "all"
                : filters.start_date >= "2026-12-05"
                ? "7"
                : filters.start_date >= "2026-11-12"
                ? "30"
                : "90"
            }
            onChange={(e) => applyPresetRange(e.target.value === "all" ? "all" : Number(e.target.value))}
          >
            <option value="all" className="bg-[#060D09]">All 90 Days</option>
            <option value="7" className="bg-[#060D09]">Last 7 Days</option>
            <option value="30" className="bg-[#060D09]">Last 30 Days</option>
            <option value="90" className="bg-[#060D09]">Last 90 Days</option>
          </select>
        </div>

        <FilterSelect
          label="Category"
          value={filters.category}
          options={CATEGORIES}
          onChange={(v) => onChange({ ...filters, category: v })}
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          options={STATUSES}
          onChange={(v) => onChange({ ...filters, status: v })}
        />
        <FilterSelect
          label="Carrier"
          value={filters.carrier}
          options={CARRIERS}
          onChange={(v) => onChange({ ...filters, carrier: v })}
        />
        <FilterSelect
          label="Region"
          value={filters.region}
          options={REGIONS}
          onChange={(v) => onChange({ ...filters, region: v })}
        />
      </div>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-200 border border-emerald-500/30 transition"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Reset Filters
      </button>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (val: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 bg-[#040806]/90 border border-emerald-500/25 rounded-xl px-2.5 py-1 text-xs text-slate-400">
      <span>{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-slate-100 font-medium focus:outline-none cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt} value={opt} className="bg-[#060D09]">
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}
