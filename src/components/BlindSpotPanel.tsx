"use client";

import { EyeOff, Flame, Layers, ShieldAlert, Truck, Wallet } from "lucide-react";
import type { BlindSpotsResponse } from "@/lib/api";

export default function BlindSpotPanel({
  data,
  onAskAgent,
}: {
  data: BlindSpotsResponse | null;
  onAskAgent: (q: string) => void;
}) {
  if (!data) return null;

  const { silent_failures, lag_split, rto_analysis, sla_breaches, revenue_leakage, faulty_batches, return_reasons } =
    data;

  return (
    <section className="glass-3d-card rounded-2xl p-4 mb-4 border border-amber-500/25">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-amber-400" />
            Hidden E-Commerce Blind-Spot Radar
          </h2>
          <p className="text-[11px] text-slate-400">
            Exposes silent failures, warehouse vs courier blame, COD RTO, SLA breaches, faulty batches & true net revenue
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAskAgent("Summarize all hidden blind spots, faulty batches, and net revenue leakage")}
          className="text-xs px-3 py-1 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/35 hover:bg-amber-500/25 transition"
        >
          Ask AI to Audit Blind Spots
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {/* 1. Silent Failures */}
        <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>On-Time Yet Damaged / Complained</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl font-bold text-white">
            {silent_failures.on_time_but_damaged_count}{" "}
            <span className="text-xs font-medium text-rose-400">
              ({silent_failures.silent_failure_rate}% of on-time)
            </span>
          </div>
          <div className="mt-2 space-y-1">
            {silent_failures.by_carrier.slice(0, 3).map((c) => (
              <div key={c.carrier} className="flex justify-between text-[11px] text-slate-300">
                <span>{c.carrier}</span>
                <span className="text-rose-300">
                  {c.on_time_damaged} damaged ({c.silent_failure_rate}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Warehouse vs Carrier Lag Split */}
        <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Warehouse Lag vs Carrier Transit</span>
            <Truck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <div className="rounded-lg bg-slate-950/60 p-2 border border-slate-800">
              <p className="text-[10px] text-slate-400">Warehouse Packing</p>
              <p className="text-lg font-bold text-violet-300">{lag_split.avg_warehouse_processing_days}d</p>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2 border border-slate-800">
              <p className="text-[10px] text-slate-400">Carrier Transit</p>
              <p className="text-lg font-bold text-cyan-300">{lag_split.avg_carrier_transit_days}d</p>
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-300 flex justify-between">
            <span>SLA Breaches ({sla_breaches.sla_breach_rate}%):</span>
            <span className="text-amber-300 font-medium">{sla_breaches.sla_breached_orders} orders</span>
          </div>
        </div>

        {/* 3. COD RTO & Reverse Shipping Loss */}
        <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>COD RTO & Failed Deliveries</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-bold text-white">
            {rto_analysis.cod_rto_rate}%{" "}
            <span className="text-xs font-normal text-slate-400">
              COD RTO (vs {rto_analysis.prepaid_rto_rate}% Prepaid)
            </span>
          </div>
          <p className="text-[11px] text-amber-300 mt-0.5">
            Reverse Shipping Loss: ${rto_analysis.total_rto_shipping_cost.toLocaleString()}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {rto_analysis.by_region.slice(0, 4).map((r) => (
              <span key={r.region} className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {r.region}: {r.rto_rate}%
              </span>
            ))}
          </div>
        </div>

        {/* 4. Gross vs Net Retained Revenue Leakage */}
        <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Gross vs Net Revenue Leakage</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-sm font-semibold text-slate-200">
            Gross: ${revenue_leakage.gross_revenue.toLocaleString()} →{" "}
            <span className="text-emerald-400">Net: ${revenue_leakage.net_retained_revenue.toLocaleString()}</span>
          </div>
          <div className="mt-2 space-y-1 text-[11px] text-slate-400">
            <div className="flex justify-between">
              <span>Complaint Refunds:</span>
              <span className="text-rose-300">-${revenue_leakage.refund_leakage.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>RTO Reverse Shipping:</span>
              <span className="text-amber-300">-${revenue_leakage.rto_shipping_cost.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Unsettled Warehouse Loss:</span>
              <span className="text-rose-300">-${revenue_leakage.unsettled_warehouse_loss.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* 5. Faulty Batch Clusters */}
        <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Faulty Batch Defect Clusters</span>
            <Layers className="w-4 h-4 text-rose-400" />
          </div>
          <div className="space-y-1.5 mt-1">
            {faulty_batches.slice(0, 3).map((b) => (
              <button
                key={`${b.batch_id}-${b.category}`}
                type="button"
                onClick={() => onAskAgent(`List complained serial numbers in batch ${b.batch_id}`)}
                className="w-full flex items-center justify-between text-[11px] px-2 py-1 rounded-lg bg-slate-950/60 hover:bg-slate-800/80 border border-slate-800 transition"
              >
                <span className="font-mono text-rose-300">{b.batch_id}</span>
                <span className="text-slate-300">{b.category}</span>
                <span className="font-semibold text-rose-400">{b.defect_rate}% ({b.incident_units})</span>
              </button>
            ))}
          </div>
        </div>

        {/* 6. Non-Damage Return & SLA Breakdown */}
        <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3">
          <div className="text-xs text-slate-400 mb-1.5">Top Return & Listing Mismatch Reasons</div>
          <div className="flex flex-wrap gap-1.5">
            {return_reasons.slice(0, 5).map((r) => (
              <span
                key={r.reason}
                className="text-[11px] px-2 py-1 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-200"
              >
                {r.reason}: <strong className="text-amber-300">{r.count}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
