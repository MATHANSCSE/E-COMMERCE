"use client";

import { useState } from "react";
import { ClipboardCheck, FileText, Sparkles } from "lucide-react";
import { fetchClaimReport, updateClaimStatus, type ClaimsResponse } from "@/lib/api";

const STATUS_BADGE: Record<string, string> = {
  Pending: "bg-slate-700/70 text-slate-200",
  "Under Review": "bg-blue-500/20 text-blue-300 border border-blue-500/35",
  Approved: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/35",
  Rejected: "bg-rose-500/20 text-rose-300 border border-rose-500/35",
  Settled: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35",
};

export default function ClaimsTracker({
  data,
  statusFilter,
  typeFilter,
  onChangeStatusFilter,
  onChangeTypeFilter,
  onRefresh,
  onAskAgent,
}: {
  data: ClaimsResponse | null;
  statusFilter: string;
  typeFilter: string;
  onChangeStatusFilter: (v: string) => void;
  onChangeTypeFilter: (v: string) => void;
  onRefresh: () => void;
  onAskAgent: (prompt: string) => void;
}) {
  const [reportPreview, setReportPreview] = useState<Record<string, unknown> | null>(null);

  if (!data) return null;
  const { summary, items } = data;

  const handleStatusChange = async (claimId: string, nextStatus: string, lossAmount: number) => {
    await updateClaimStatus(claimId, {
      claim_status: nextStatus,
      submitted_date: nextStatus !== "Pending" ? "2026-12-12" : undefined,
      claim_reference_number: nextStatus !== "Pending" ? `REF-${claimId}` : undefined,
      settled_amount: nextStatus === "Settled" ? lossAmount : undefined,
    });
    onRefresh();
  };

  const handleViewReport = async (claimId: string) => {
    const rep = await fetchClaimReport(claimId);
    setReportPreview(rep);
  };

  return (
    <section className="glass-3d-card rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-emerald-400" />
            Warehouse Damage Claims & Financial Recovery Tracker
          </h2>
          <p className="text-[11px] text-slate-400">
            Total Loss: <strong className="text-amber-300">${summary.total_financial_loss.toLocaleString()}</strong> ·
            Settled: <strong className="text-emerald-300">${summary.total_settled_amount.toLocaleString()}</strong> ({summary.recovery_rate}% recovery) ·
            Open: {summary.open_claims}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => onChangeTypeFilter(e.target.value)}
            className="bg-slate-900/80 border border-slate-700 rounded-xl px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="All">All Claim Types</option>
            <option value="Supplier Claim">Supplier Claim</option>
            <option value="Transporter Claim">Transporter Claim</option>
            <option value="Insurance Claim">Insurance Claim</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => onChangeStatusFilter(e.target.value)}
            className="bg-slate-900/80 border border-slate-700 rounded-xl px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Under Review">Under Review</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Settled">Settled</option>
          </select>

          <button
            type="button"
            onClick={() => onAskAgent("Summarize all warehouse damage claims and total financial loss by claim type")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs bg-blue-600/20 text-blue-300 border border-blue-500/35 hover:bg-blue-600/35"
          >
            <Sparkles className="w-3.5 h-3.5" /> AI Summarize Claims
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Claim & Serial #</th>
              <th className="py-2 pr-3">Barcode & Invoice</th>
              <th className="py-2 pr-3">Damage & Qty</th>
              <th className="py-2 pr-3">Loss / Settled</th>
              <th className="py-2 pr-3">Claim Type & Party</th>
              <th className="py-2 pr-3">Approval Status</th>
              <th className="py-2 text-right">Report</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.slice(0, 8).map((c) => (
              <tr key={c.claim_id} className="hover:bg-slate-800/40">
                <td className="py-2 pr-3">
                  <div className="font-semibold text-white">{c.claim_id}</div>
                  <div className="font-mono text-[10px] text-rose-300">{c.serial_number}</div>
                </td>
                <td className="py-2 pr-3 text-slate-300">
                  <div>{c.barcode}</div>
                  <div className="text-[10px] text-slate-400">{c.invoice_number}</div>
                </td>
                <td className="py-2 pr-3 text-slate-200">
                  {c.damage_type}
                  <div className="text-[10px] text-slate-400">Qty: {c.damaged_quantity}</div>
                </td>
                <td className="py-2 pr-3">
                  <div className="text-amber-300 font-semibold">${c.estimated_loss_amount.toFixed(2)}</div>
                  <div className="text-[10px] text-emerald-300">Settled: ${c.settled_amount.toFixed(2)}</div>
                </td>
                <td className="py-2 pr-3 text-slate-300">
                  <div>{c.claim_type}</div>
                  <div className="text-[10px] text-slate-400">{c.responsible_party}</div>
                </td>
                <td className="py-2 pr-3">
                  <select
                    aria-label={`Status for ${c.claim_id}`}
                    value={c.claim_status}
                    onChange={(e) => handleStatusChange(c.claim_id, e.target.value, c.estimated_loss_amount)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium focus:outline-none cursor-pointer ${
                      STATUS_BADGE[c.claim_status] || "bg-slate-800 text-slate-200"
                    }`}
                  >
                    <option value="Pending" className="bg-slate-900">Pending</option>
                    <option value="Under Review" className="bg-slate-900">Under Review</option>
                    <option value="Approved" className="bg-slate-900">Approved</option>
                    <option value="Rejected" className="bg-slate-900">Rejected</option>
                    <option value="Settled" className="bg-slate-900">Settled</option>
                  </select>
                </td>
                <td className="py-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleViewReport(c.claim_id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                  >
                    <FileText className="w-3 h-3" /> Report
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {reportPreview && (
        <div className="mt-3 p-3 rounded-xl bg-slate-950/85 border border-blue-500/35 text-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-blue-300">{String(reportPreview.report_title)}</span>
            <button type="button" onClick={() => setReportPreview(null)} className="text-slate-400 hover:text-white">
              Close
            </button>
          </div>
          <pre className="text-[11px] text-slate-300 overflow-x-auto">
            {JSON.stringify(reportPreview, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
}
