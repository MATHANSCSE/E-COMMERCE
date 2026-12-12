"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import EChartBox from "./EChartBox";
import type { DeliveryTimesResponse } from "@/lib/api";

const HUB_COORDS: Record<string, [number, number]> = {
  "Delhi Hub": [-0.6, 1.4],
  "New Delhi": [-0.5, 1.3],
  Jaipur: [-1.1, 0.9],
  "Chandigarh Hub": [-0.8, 1.8],
  Chandigarh: [-0.8, 1.8],
  "Mumbai Hub": [-1.8, -0.3],
  Mumbai: [-1.8, -0.3],
  Pune: [-1.4, -0.5],
  Ahmedabad: [-1.9, 0.4],
  "Kolkata Hub": [1.7, 0.3],
  Kolkata: [1.7, 0.3],
  Patna: [1.1, 0.8],
  Bhubaneswar: [1.4, -0.2],
  "Chennai Hub": [0.5, -1.6],
  Chennai: [0.5, -1.6],
  "Bengaluru Hub": [-0.3, -1.5],
  Bengaluru: [-0.3, -1.5],
  "Hyderabad Hub": [0.1, -0.8],
  Hyderabad: [0.1, -0.8],
};

function ThreeRoutesCanvas({ routes }: { routes: DeliveryTimesResponse["routes"] }) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || 440;
    const height = el.clientHeight || 240;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, -3.4, 3.8);
    camera.lookAt(0, 0, 0.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    // Subtle spatial grid base plane
    const grid = new THREE.GridHelper(5.5, 14, 0x3b82f6, 0x1e293b);
    grid.rotation.x = Math.PI / 2;
    group.add(grid);

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);

    const animatedDots: Array<{ curve: THREE.QuadraticBezierCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = [];
    const placedNodes = new Set<string>();

    const addNode = (name: string, color: number) => {
      if (placedNodes.has(name)) return;
      placedNodes.add(name);
      const [x, y] = HUB_COORDS[name] || [0, 0];
      const geo = new THREE.SphereGeometry(0.08, 16, 16);
      const mat = new THREE.MeshBasicMaterial({ color });
      const sphere = new THREE.Mesh(geo, mat);
      sphere.position.set(x, y, 0.06);
      group.add(sphere);
    };

    routes.slice(0, 10).forEach((route, idx) => {
      const [sx, sy] = HUB_COORDS[route.origin_hub] || [-1, 0];
      const [ex, ey] = HUB_COORDS[route.destination_city] || [1, 0];
      const color = route.delay_rate > 25 ? 0xef4444 : route.delay_rate > 14 ? 0xf59e0b : 0x10b981;

      addNode(route.origin_hub, 0x60a5fa);
      addNode(route.destination_city, color);

      const midX = (sx + ex) / 2;
      const midY = (sy + ey) / 2;
      const arcHeight = 0.55 + Math.hypot(ex - sx, ey - sy) * 0.28;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(sx, sy, 0.06),
        new THREE.Vector3(midX, midY, arcHeight),
        new THREE.Vector3(ex, ey, 0.06)
      );

      const pts = curve.getPoints(36);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.78 });
      group.add(new THREE.Line(lineGeo, lineMat));

      const dotGeo = new THREE.SphereGeometry(0.048, 10, 10);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const dotMesh = new THREE.Mesh(dotGeo, dotMat);
      group.add(dotMesh);
      animatedDots.push({ curve, mesh: dotMesh, speed: 0.25 + (idx % 3) * 0.08, offset: idx * 0.17 });
    });

    let frameId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      group.rotation.z = Math.sin(t * 0.22) * 0.18;
      animatedDots.forEach((d) => {
        const u = (t * d.speed + d.offset) % 1;
        d.mesh.position.copy(d.curve.getPoint(u));
      });
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 440;
      const h = mountRef.current.clientHeight || 240;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, [routes]);

  return <div ref={mountRef} className="w-full h-[225px] rounded-xl overflow-hidden bg-slate-950/50 border border-slate-800/70" />;
}

export default function DeliveryChart({
  data,
  is3D,
}: {
  data: DeliveryTimesResponse | null;
  is3D: boolean;
}) {
  const [viewTab, setViewTab] = useState<"routes" | "buckets" | "trend">(is3D ? "routes" : "buckets");

  const bucketsOption = useMemo(() => {
    const buckets = data?.buckets || [];
    if (is3D) {
      return {
        tooltip: {
          backgroundColor: "rgba(15,23,42,0.95)",
          textStyle: { color: "#e2e8f0" },
          formatter: (p: { value: [number, number, number] }) =>
            `${buckets[p.value[0]]?.bucket || ""}: <b>${p.value[2]}</b> orders`,
        },
        xAxis3D: {
          type: "category",
          data: buckets.map((b) => b.bucket),
          axisLabel: { color: "#cbd5e1", fontSize: 11 },
        },
        yAxis3D: { type: "category", data: ["Deliveries"], axisLabel: { show: false } },
        zAxis3D: { type: "value", axisLabel: { color: "#94a3b8", fontSize: 10 } },
        grid3D: {
          boxWidth: 150,
          boxDepth: 45,
          boxHeight: 90,
          viewControl: { alpha: 22, beta: 24, distance: 195 },
          light: { main: { intensity: 1.3 }, ambient: { intensity: 0.45 } },
        },
        series: [
          {
            type: "bar3D",
            barSize: 22,
            shading: "lambert",
            data: buckets.map((b, i) => ({
              value: [i, 0, b.count],
              itemStyle: {
                color: i === 0 ? "#10B981" : i === 1 ? "#3B82F6" : i === 2 ? "#F59E0B" : "#EF4444",
              },
            })),
          },
        ],
      };
    }

    return {
      tooltip: { trigger: "axis", backgroundColor: "rgba(15,23,42,0.95)", textStyle: { color: "#e2e8f0" } },
      grid: { left: 40, right: 16, top: 20, bottom: 28 },
      xAxis: { type: "category", data: buckets.map((b) => b.bucket), axisLabel: { color: "#cbd5e1" } },
      yAxis: { type: "value", axisLabel: { color: "#94a3b8" }, splitLine: { lineStyle: { color: "#1e293b" } } },
      series: [
        {
          type: "bar",
          data: buckets.map((b, i) => ({
            value: b.count,
            itemStyle: {
              borderRadius: [6, 6, 0, 0],
              color: i === 0 ? "#10B981" : i === 1 ? "#3B82F6" : i === 2 ? "#F59E0B" : "#EF4444",
            },
          })),
        },
      ],
    };
  }, [data, is3D]);

  const trendOption = useMemo(() => {
    const trend = data?.trend || [];
    return {
      tooltip: { trigger: "axis", backgroundColor: "rgba(15,23,42,0.95)", textStyle: { color: "#e2e8f0" } },
      legend: { data: ["Actual Days", "Estimated SLA", "Warehouse Lag", "Carrier Transit"], textStyle: { color: "#cbd5e1", fontSize: 10 }, top: 0 },
      grid: { left: 38, right: 14, top: 30, bottom: 26 },
      xAxis: { type: "category", data: trend.map((t) => t.week.replace("2026-", "")), axisLabel: { color: "#94a3b8", fontSize: 10 } },
      yAxis: { type: "value", axisLabel: { color: "#94a3b8", fontSize: 10 }, splitLine: { lineStyle: { color: "#1e293b" } } },
      series: [
        { name: "Actual Days", type: "line", smooth: true, data: trend.map((t) => t.actual_days), itemStyle: { color: "#3B82F6" } },
        { name: "Estimated SLA", type: "line", smooth: true, lineStyle: { type: "dashed" }, data: trend.map((t) => t.estimated_days), itemStyle: { color: "#F59E0B" } },
        { name: "Warehouse Lag", type: "line", smooth: true, data: trend.map((t) => t.warehouse_days), itemStyle: { color: "#8B5CF6" } },
        { name: "Carrier Transit", type: "line", smooth: true, data: trend.map((t) => t.transit_days), itemStyle: { color: "#10B981" } },
      ],
    };
  }, [data]);

  return (
    <div className="glass-3d-card rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h2 className="text-sm font-semibold text-white">3D Delivery Routes & Time</h2>
          <p className="text-[11px] text-slate-400">Hub-to-city transit health, duration buckets & warehouse vs courier split</p>
        </div>
        <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800 text-[11px]">
          {is3D && (
            <button
              type="button"
              onClick={() => setViewTab("routes")}
              className={`px-2 py-0.5 rounded-lg transition ${viewTab === "routes" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"}`}
            >
              3D Routes
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewTab("buckets")}
            className={`px-2 py-0.5 rounded-lg transition ${viewTab === "buckets" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            Duration
          </button>
          <button
            type="button"
            onClick={() => setViewTab("trend")}
            className={`px-2 py-0.5 rounded-lg transition ${viewTab === "trend" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            Trend
          </button>
        </div>
      </div>

      {viewTab === "routes" && is3D ? (
        <div>
          <ThreeRoutesCanvas routes={data?.routes || []} />
          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Fast (&lt;14% delay)</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Moderate</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> Bottleneck (&gt;25%)</span>
            </span>
            <span>{data?.routes.length || 0} active hub corridors</span>
          </div>
        </div>
      ) : viewTab === "trend" ? (
        <EChartBox option={trendOption} height={248} enable3D={false} />
      ) : (
        <EChartBox option={bucketsOption} height={248} enable3D={is3D} />
      )}
    </div>
  );
}
