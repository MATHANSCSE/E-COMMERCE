"use client";

import { useMemo } from "react";
import EChartBox from "./EChartBox";
import type { OverviewResponse } from "@/lib/api";

const STATUS_COLORS: Record<string, string> = {
  Delivered: "#10B981",
  Delayed: "#EF4444",
  "In Transit": "#3B82F6",
  Processing: "#6366F1",
  Returned: "#F59E0B",
  Cancelled: "#64748B",
};

export default function StatusChart({
  data,
  is3D,
  onSelectStatus,
}: {
  data: OverviewResponse | null;
  is3D: boolean;
  onSelectStatus: (status: string) => void;
}) {
  const breakdown = data?.status_breakdown || [];

  const option = useMemo(() => {
    if (is3D) {
      const seriesData = breakdown.map((item, idx) => [
        idx,
        0,
        item.count,
        item.percentage,
        item.status,
      ]);
      return {
        tooltip: {
          backgroundColor: "rgba(15,23,42,0.95)",
          borderColor: "rgba(148,163,184,0.25)",
          textStyle: { color: "#e2e8f0", fontSize: 12 },
          formatter: (params: { value: [number, number, number, number, string] }) => {
            const [, , count, pct, label] = params.value;
            return `<b>${label}</b><br/>Orders: ${count} (${pct}%)<br/><span style="color:#93c5fd">Click to filter</span>`;
          },
        },
        xAxis3D: {
          type: "category",
          data: breakdown.map((b) => b.status),
          axisLabel: { color: "#cbd5e1", fontSize: 10 },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        yAxis3D: {
          type: "category",
          data: ["Orders"],
          axisLabel: { show: false },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        zAxis3D: {
          type: "value",
          axisLabel: { color: "#94a3b8", fontSize: 10 },
          splitLine: { lineStyle: { color: "rgba(148,163,184,0.12)" } },
        },
        grid3D: {
          boxWidth: 170,
          boxDepth: 45,
          boxHeight: 90,
          viewControl: {
            alpha: 24,
            beta: 28,
            distance: 210,
            autoRotate: false,
          },
          light: {
            main: { intensity: 1.3, shadow: true },
            ambient: { intensity: 0.45 },
          },
        },
        series: [
          {
            type: "bar3D",
            data: seriesData.map((d) => ({
              value: d,
              itemStyle: { color: STATUS_COLORS[d[4] as string] || "#3B82F6", opacity: 0.92 },
            })),
            shading: "lambert",
            barSize: 18,
            label: { show: false },
            emphasis: { label: { show: true, textStyle: { color: "#fff", fontSize: 11 } } },
          },
        ],
      };
    }

    return {
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(15,23,42,0.95)",
        textStyle: { color: "#e2e8f0" },
        formatter: "{b}: {c} ({d}%)",
      },
      legend: {
        right: 8,
        top: "center",
        orient: "vertical",
        textStyle: { color: "#cbd5e1", fontSize: 11 },
      },
      series: [
        {
          name: "Order Status",
          type: "pie",
          radius: ["48%", "75%"],
          center: ["36%", "50%"],
          itemStyle: { borderRadius: 6, borderColor: "#0B1120", borderWidth: 2 },
          label: { show: false },
          data: breakdown.map((b) => ({
            name: b.status,
            value: b.count,
            itemStyle: { color: STATUS_COLORS[b.status] || "#3B82F6" },
          })),
        },
      ],
    };
  }, [breakdown, is3D]);

  return (
    <div className="glass-3d-card rounded-2xl p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-sm font-semibold text-white">Order Status Mix</h2>
          <p className="text-[11px] text-slate-400">
            {is3D ? "Drag to orbit 3D bars · Click bar to filter" : "Distribution across fulfillment states"}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {breakdown.slice(0, 4).map((b) => (
            <button
              key={b.status}
              type="button"
              onClick={() => onSelectStatus(b.status)}
              className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700 text-slate-200 hover:border-blue-400"
            >
              <span
                className="inline-block w-1.5 h-1.5 rounded-full mr-1"
                style={{ backgroundColor: STATUS_COLORS[b.status] || "#3B82F6" }}
              />
              {b.status} {b.percentage}%
            </button>
          ))}
        </div>
      </div>

      <EChartBox
        option={option}
        height={250}
        enable3D={is3D}
        onChartClick={(params) => {
          const val = params.value as unknown;
          if (Array.isArray(val) && typeof val[4] === "string") {
            onSelectStatus(val[4]);
          } else if (typeof params.name === "string") {
            onSelectStatus(params.name);
          }
        }}
      />
    </div>
  );
}
