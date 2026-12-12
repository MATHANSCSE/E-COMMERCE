"use client";

import { useMemo } from "react";
import EChartBox from "./EChartBox";
import type { CategoriesResponse } from "@/lib/api";

export default function CategoryChart({
  data,
  is3D,
  onSelectCategory,
}: {
  data: CategoriesResponse | null;
  is3D: boolean;
  onSelectCategory: (cat: string) => void;
}) {
  const categories = data?.categories || [];

  const option = useMemo(() => {
    if (is3D) {
      const barData: Array<{ value: [number, number, number, string]; itemStyle: { color: string } }> = [];
      categories.forEach((c, idx) => {
        barData.push({
          value: [idx, 0, Math.round(c.revenue / 1000), c.category],
          itemStyle: { color: "#3B82F6" },
        });
        barData.push({
          value: [idx, 1, c.delay_rate, c.category],
          itemStyle: { color: "#F59E0B" },
        });
        barData.push({
          value: [idx, 2, c.damage_rate * 2, c.category],
          itemStyle: { color: "#EF4444" },
        });
      });

      return {
        tooltip: {
          backgroundColor: "rgba(15,23,42,0.95)",
          textStyle: { color: "#e2e8f0", fontSize: 12 },
          formatter: (p: { value: [number, number, number, string] }) => {
            const c = categories[p.value[0]];
            if (!c) return "";
            return `<b>${c.category}</b><br/>Revenue: $${c.revenue.toLocaleString()}<br/>Orders: ${c.order_count}<br/>Delay Rate: ${c.delay_rate}%<br/>Damage Rate: ${c.damage_rate}%<br/><span style="color:#93c5fd">Click to filter</span>`;
          },
        },
        xAxis3D: {
          type: "category",
          data: categories.map((c) => c.category),
          axisLabel: { color: "#cbd5e1", fontSize: 10 },
        },
        yAxis3D: {
          type: "category",
          data: ["Rev ($k)", "Delay %", "Damage x2"],
          axisLabel: { color: "#94a3b8", fontSize: 10 },
        },
        zAxis3D: { type: "value", axisLabel: { color: "#94a3b8", fontSize: 10 } },
        grid3D: {
          boxWidth: 165,
          boxDepth: 85,
          boxHeight: 90,
          viewControl: { alpha: 22, beta: 32, distance: 215 },
          light: { main: { intensity: 1.3 }, ambient: { intensity: 0.45 } },
        },
        series: [
          {
            type: "bar3D",
            barSize: 14,
            shading: "lambert",
            data: barData,
          },
        ],
      };
    }

    return {
      tooltip: { trigger: "axis", backgroundColor: "rgba(15,23,42,0.95)", textStyle: { color: "#e2e8f0" } },
      legend: { data: ["Revenue ($k)", "Delay %", "Damage %"], textStyle: { color: "#cbd5e1", fontSize: 10 } },
      grid: { left: 42, right: 36, top: 30, bottom: 26 },
      xAxis: { type: "category", data: categories.map((c) => c.category), axisLabel: { color: "#cbd5e1", fontSize: 10 } },
      yAxis: [
        { type: "value", axisLabel: { color: "#94a3b8" }, splitLine: { lineStyle: { color: "#1e293b" } } },
        { type: "value", axisLabel: { color: "#94a3b8", formatter: "{value}%" }, splitLine: { show: false } },
      ],
      series: [
        {
          name: "Revenue ($k)",
          type: "bar",
          data: categories.map((c) => Math.round(c.revenue / 1000)),
          itemStyle: { color: "#3B82F6", borderRadius: [5, 5, 0, 0] },
        },
        {
          name: "Delay %",
          type: "bar",
          yAxisIndex: 1,
          data: categories.map((c) => c.delay_rate),
          itemStyle: { color: "#F59E0B", borderRadius: [5, 5, 0, 0] },
        },
        {
          name: "Damage %",
          type: "bar",
          yAxisIndex: 1,
          data: categories.map((c) => c.damage_rate),
          itemStyle: { color: "#EF4444", borderRadius: [5, 5, 0, 0] },
        },
      ],
    };
  }, [categories, is3D]);

  return (
    <div className="glass-3d-card rounded-2xl p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-sm font-semibold text-white">Top Categories Performance</h2>
          <p className="text-[11px] text-slate-400">
            Revenue ($k) vs Delay Rate (%) vs Damage Rate (%) · Click bar to filter
          </p>
        </div>
      </div>

      <EChartBox
        option={option}
        height={240}
        enable3D={is3D}
        onChartClick={(p) => {
          const val = p.value as unknown;
          if (Array.isArray(val) && typeof val[3] === "string") {
            onSelectCategory(val[3]);
          } else if (typeof p.name === "string") {
            onSelectCategory(p.name);
          }
        }}
      />
    </div>
  );
}
