"use client";

import { Download, FileSpreadsheet, Sparkles, TrendingDown, Wallet } from "lucide-react";
import type { BlindSpotsResponse, ClaimsResponse, ComplaintRecord, OverviewResponse } from "@/lib/api";

interface ReportsViewProps {
  overview: OverviewResponse | null;
  blindSpots: BlindSpotsResponse | null;
  claims: ClaimsResponse | null;
  complaints: ComplaintRecord[];
  onAskAgent: (prompt: string) => void;
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsView({
  overview,
  blindSpots,
  claims,
  complaints,
  onAskAgent,
}: ReportsViewProps) {
  const rev = blindSpots?.revenue_leakage;

  return (
    <section className="space-y-4">
      <div className="glass-3d-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              Executive Reports & Export Center
            </h2>
            <p className="text-xs text-slate-400">
              Download grounded JSON audit exports or generate AI executive summaries
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadJson("orderly-blind-spots-report.json", { overview, blindSpots })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40"
            >
              <Download className="w-3.5 h-3.5" /> Export Blind-Spot Report
            </button>
            <button
              type="button"
              onClick={() => downloadJson("orderly-serial-complaints.json", complaints)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-emerald-950/60 text-slate-200 border border-emerald-500/25"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" /> Export Serial Complaints
            </button>
            <button
              type="button"
              onClick={() => downloadJson("orderly-warehouse-claims.json", claims)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-emerald-950/60 text-slate-200 border border-emerald-500/25"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" /> Export Damage Claims
            </button>
            <button
              type="button"
              onClick={() =>
                onAskAgent("Generate an executive audit summary of Gross vs Net Revenue, faulty batches, and warehouse claims")
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold emerald-glow-btn text-slate-950"
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Executive Audit
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#040806]/80 border border-emerald-500/20 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Net Revenue Audit</span>
              <Wallet className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Gross Sales:</span>
                <span className="text-white font-semibold">${rev?.gross_revenue.toLocaleString() || "0"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Complaint Refunds:</span>
                <span className="text-rose-300">-${rev?.refund_leakage.toLocaleString() || "0"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">COD RTO Reverse Cost:</span>
                <span className="text-amber-300">-${rev?.rto_shipping_cost.toLocaleString() || "0"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Unsettled Claims Loss:</span>
                <span className="text-rose-300">-${rev?.unsettled_warehouse_loss.toLocaleString() || "0"}</span>
              </div>
              <div className="pt-2 border-t border-emerald-500/20 flex justify-between font-bold">
                <span className="text-emerald-300">Net Retained Revenue:</span>
                <span className="text-emerald-400">${rev?.net_retained_revenue.toLocaleString() || "0"}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#040806]/80 border border-emerald-500/20 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Warehouse Claim Recovery</span>
              <TrendingDown className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Damage Claims:</span>
                <span className="text-white font-semibold">{claims?.summary.total_claims || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Damaged Units:</span>
                <span className="text-white">{claims?.summary.total_damaged_qty || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Financial Loss:</span>
                <span className="text-amber-300">${claims?.summary.total_financial_loss.toLocaleString() || "0"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Settled Payout:</span>
                <span className="text-emerald-400">${claims?.summary.total_settled_amount.toLocaleString() || "0"}</span>
              </div>
              <div className="pt-2 border-t border-emerald-500/20 flex justify-between font-bold">
                <span className="text-emerald-300">Recovery Rate:</span>
                <span className="text-emerald-400">{claims?.summary.recovery_rate || 0}%</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#040806]/80 border border-emerald-500/20 p-4">
            <div className="text-xs text-slate-400 mb-2">Top Faulty Batch Clusters</div>
            <div className="space-y-2">
              {(blindSpots?.faulty_batches || []).slice(0, 4).map((b) => (
                <div key={`${b.batch_id}-${b.category}`} className="flex items-center justify-between text-xs">
                  <span className="font-mono text-emerald-300">{b.batch_id}</span>
                  <span className="text-slate-400">{b.category}</span>
                  <span className="text-rose-300 font-semibold">{b.defect_rate}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
