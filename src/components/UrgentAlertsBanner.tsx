"use client";

import { AlertTriangle, ShieldAlert } from "lucide-react";
import type { AlertItem } from "@/lib/api";

export default function UrgentAlertsBanner({
  alerts,
  onAskAgent,
}: {
  alerts: AlertItem[];
  onAskAgent: (prompt: string) => void;
}) {
  if (!alerts.length) return null;

  return (
    <section className="mb-4 grid grid-cols-1 md:grid-cols-3 gap-3">
      {alerts.map((alert) => {
        const isCritical = alert.severity === "critical";
        return (
          <button
            key={alert.id}
            type="button"
            onClick={() => onAskAgent(`Investigate this alert in detail: ${alert.title}`)}
            className={`text-left rounded-2xl p-3 border backdrop-blur-md transition hover:-translate-y-0.5 ${
              isCritical
                ? "bg-rose-950/35 border-rose-500/40 hover:border-rose-400/70"
                : "bg-amber-950/30 border-amber-500/35 hover:border-amber-400/70"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isCritical ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{alert.title}</p>
                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">{alert.message}</p>
              </div>
            </div>
          </button>
        );
      })}
    </section>
  );
}
