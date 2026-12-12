"use client";

import { useEffect, useRef } from "react";
import type { ECharts, EChartsOption } from "echarts";

interface EChartBoxProps {
  option: EChartsOption | Record<string, unknown>;
  height?: number;
  enable3D?: boolean;
  onChartClick?: (params: Record<string, unknown>) => void;
}

export default function EChartBox({ option, height = 270, enable3D = true, onChartClick }: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);

  useEffect(() => {
    let disposed = false;
    let instance: ECharts | null = null;

    async function init() {
      const echarts = await import("echarts");
      if (enable3D) {
        await import("echarts-gl");
      }
      if (disposed || !containerRef.current) return;
      instance = echarts.init(containerRef.current, undefined, { renderer: "canvas" });
      chartRef.current = instance;
      instance.setOption(option as EChartsOption, true);
      if (onChartClick) {
        instance.on("click", (params) => onChartClick(params as unknown as Record<string, unknown>));
      }
    }

    init();

    const handleResize = () => chartRef.current?.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      window.removeEventListener("resize", handleResize);
      instance?.dispose();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enable3D]);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(option as EChartsOption, true);
    }
  }, [option]);

  return <div ref={containerRef} style={{ height: `${height}px`, width: "100%" }} />;
}
