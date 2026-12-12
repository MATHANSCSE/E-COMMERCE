"use client";

import { AlertCircle, CheckCircle2, Clock, DollarSign, Package } from "lucide-react";
import type { OverviewResponse } from "@/lib/api";

export default function KpiCards({ data }: { data: OverviewResponse | null }) {
  const k = data?.kpis;

  const cards = [
    {
      label: "Total Orders",
      value: k ? k.total_orders.toLocaleString() : "—",
      sub: k ? `${k.complaint_orders} complaints · ${k.damaged_orders} damaged` : "Loading...",
      icon: Package,
      accent: "text-blue-400 border-blue-500/30",
    },
    {
      label: "On-Time Rate",
      value: k ? `${k.on_time_rate}%` : "—",
      sub: k ? `${k.sla_breached_orders} SLA breaches` : "Loading...",
      icon: CheckCircle2,
      accent: "text-emerald-400 border-emerald-500/30",
    },
    {
      label: "Avg Delivery",
      value: k ? `${k.avg_delivery_days} days` : "—",
      sub: "Order to delivered avg",
      icon: Clock,
      accent: "text-cyan-400 border-cyan-500/30",
    },
    {
      label: "Delayed Orders",
      value: k ? k.delayed_orders.toLocaleString() : "—",
      sub: k ? `${k.delay_rate}% delay rate · ${k.rto_orders} RTO` : "Loading...",
      icon: AlertCircle,
      accent: "text-amber-400 border-amber-500/30",
    },
    {
      label: "Gross / Net Revenue",
      value: k ? `$${k.total_revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : "—",
      sub: k
        ? `Net retained: $${k.net_retained_revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
        : "Loading...",
      icon: DollarSign,
      accent: "text-indigo-400 border-indigo-500/30",
    },
  ];

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 mb-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className={`glass-3d-card rounded-2xl p-4 border ${card.accent.split(" ")[1]}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-400">{card.label}</span>
              <Icon className={`w-4 h-4 ${card.accent.split(" ")[0]}`} />
            </div>
            <div className="text-2xl font-bold tracking-tight text-white">{card.value}</div>
            <p className="text-[11px] text-slate-400 mt-1">{card.sub}</p>
          </div>
        );
      })}
    </section>
  );
}
