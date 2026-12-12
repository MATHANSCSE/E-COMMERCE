"use client";

import { useMemo } from "react";
import EChartBox from "./EChartBox";
import type { DelaysResponse } from "@/lib/api";

export default function DelayChart({
  data,
  groupBy,
  onChangeGroupBy,
  is3D,
}: {
  data: DelaysResponse | null;
  groupBy: string;
  onChangeGroupBy: (g: string) => void;
  is3D: boolean;
}) {
  const items = data?.items || [];
  const reasons = data?.by_reason || [];

  const option = useMemo(() => {
    if (is3D) {
      return {
        tooltip: {
          backgroundColor: "rgba(15,23,42,0.95)",
          textStyle: { color: "#e2e8f0", fontSize: 12 },
          formatter: (p: { value: [number, number, number] }) => {
            const item = items[p.value[0]];
            if (!item) return "";
            return `<b>${item.label}</b><br/>Delayed: ${item.delayed_orders} (${item.delay_rate}%)<br/>Avg Delay: ${item.avg_delay_days}d<br/>Top Cause: ${item.top_reason}`;
          },
        },
        xAxis3D: {
          type: "category",
          data: items.map((i) => i.label),
          axisLabel: { color: "#cbd5e1", fontSize: 10 },
        },
        yAxis3D: { type: "category", data: ["Delay %"], axisLabel: { show: false } },
        zAxis3D: { type: "value", axisLabel: { color: "#94a3b8", fontSize: 10 } },
        grid3D: {
          boxWidth: 160,
          boxDepth: 45,
          boxHeight: 85,
          viewControl: { alpha: 20, beta: 26, distance: 200 },
          light: { main: { intensity: 1.3 }, ambient: { intensity: 0.45 } },
        },
        series: [
          {
            type: "bar3D",
            barSize: 20,
            shading: "lambert",
            data: items.map((item, idx) => ({
              value: [idx, 0, item.delay_rate],
              itemStyle: {
                color: item.delay_rate > 20 ? "#EF4444" : item.delay_rate > 14 ? "#F59E0B" : "#8B5CF6",
              },
            })),
          },
        ],
      };
    }

    return {
      tooltip: { trigger: "axis", backgroundColor: "rgba(15,23,42,0.95)", textStyle: { color: "#e2e8f0" } },
      grid: { left: 95, right: 24, top: 12, bottom: 24 },
      xAxis: { type: "value", axisLabel: { color: "#94a3b8", formatter: "{value}%" }, splitLine: { lineStyle: { color: "#1e293b" } } },
      yAxis: { type: "category", data: items.map((i) => i.label), axisLabel: { color: "#cbd5e1" } },
      series: [
        {
          type: "bar",
          data: items.map((i) => ({
            value: i.delay_rate,
            itemStyle: {
              borderRadius: [0, 6, 6, 0],
              color: i.delay_rate > 20 ? "#EF4444" : "#F59E0B",
            },
          })),
        },
      ],
    };
  }, [items, is3D]);

  return (
    <div className="glass-3d-card rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h2 className="text-sm font-semibold text-white">Delay Rate & Root Causes</h2>
          <p className="text-[11px] text-slate-400">
            {reasons.slice(0, 3).map((r) => `${r.reason} ${r.percentage}%`).join(" · ") || "Analyzing delays..."}
          </p>
        </div>

        <select
          aria-label="Delay Group By"
          value={groupBy}
          onChange={(e) => onChangeGroupBy(e.target.value)}
          className="bg-slate-900/80 border border-slate-700 rounded-xl px-2.5 py-1 text-xs text-slate-200 focus:outline-none"
        >
          <option value="carrier">By Carrier</option>
          <option value="region">By Region</option>
          <option value="category">By Category</option>
          <option value="reason">By Delay Reason</option>
        </select>
      </div>

      <EChartBox option={option} height={240} enable3D={is3D} />
    </div>
  );
}
