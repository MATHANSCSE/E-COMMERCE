"use client";

import { AlertTriangle, FilePlus2, Search } from "lucide-react";
import type { ComplaintRecord, OrderRecord } from "@/lib/api";

interface OrdersTableProps {
  activeTab: "orders" | "serials";
  onChangeTab: (t: "orders" | "serials") => void;
  orders: OrderRecord[];
  ordersTotal: number;
  ordersPage: number;
  onOrdersPage: (p: number) => void;
  onlyBlindSpots: boolean;
  onToggleBlindSpots: () => void;
  complaints: ComplaintRecord[];
  complaintsTotal: number;
  complaintsPage: number;
  onComplaintsPage: (p: number) => void;
  search: string;
  onSearchChange: (s: string) => void;
  onOpenClaimForItem: (prefill: {
    order_id: string;
    incident_id?: string;
    serial_number: string;
    sku: string;
    carrier: string;
    unit_price: number;
  }) => void;
}

export default function OrdersTable(props: OrdersTableProps) {
  const {
    activeTab,
    onChangeTab,
    orders,
    ordersTotal,
    ordersPage,
    onOrdersPage,
    onlyBlindSpots,
    onToggleBlindSpots,
    complaints,
    complaintsTotal,
    complaintsPage,
    onComplaintsPage,
    search,
    onSearchChange,
    onOpenClaimForItem,
  } = props;

  return (
    <section className="glass-3d-card rounded-2xl p-4 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeTab("serials")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === "serials"
                ? "bg-rose-600/90 text-white shadow-lg shadow-rose-600/25"
                : "bg-slate-900/70 text-slate-300 border border-slate-700 hover:text-white"
            }`}
          >
            Complained & Damaged Serial Numbers ({complaintsTotal})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab("orders")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === "orders"
                ? "bg-blue-600/90 text-white shadow-lg shadow-blue-600/25"
                : "bg-slate-900/70 text-slate-300 border border-slate-700 hover:text-white"
            }`}
          >
            Orders Drill-Down ({ordersTotal})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "orders" && (
            <button
              type="button"
              onClick={onToggleBlindSpots}
              className={`px-2.5 py-1.5 rounded-xl text-xs border transition ${
                onlyBlindSpots
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                  : "bg-slate-900/70 border-slate-700 text-slate-300"
              }`}
            >
              {onlyBlindSpots ? "Showing Blind Spots Only" : "Filter Blind Spots"}
            </button>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Serial #, Order ID, SKU, Batch..."
              className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-900/80 border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-64"
            />
          </div>
        </div>
      </div>

      {activeTab === "serials" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Serial Number</th>
                <th className="py-2 pr-3">Product & Batch</th>
                <th className="py-2 pr-3">Complaint / Damage</th>
                <th className="py-2 pr-3">Stage & Carrier</th>
                <th className="py-2 pr-3">Severity</th>
                <th className="py-2 pr-3">Refund</th>
                <th className="py-2 text-right">Claim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {complaints.map((c) => (
                <tr key={c.incident_id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-mono text-rose-300 font-semibold whitespace-nowrap">
                    {c.serial_number}
                    <div className="text-[10px] text-slate-500">{c.order_id}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="text-slate-100 font-medium">{c.product_name}</div>
                    <div className="text-[10px] text-slate-400">
                      {c.sku} · <span className="text-amber-300">{c.batch_id}</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      <AlertTriangle className="w-3 h-3" /> {c.complaint_type}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5 max-w-[240px] xl:max-w-md truncate">{c.complaint_notes}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    {c.damage_stage}
                    <div className="text-[10px] text-slate-400">{c.carrier} · {c.destination_region}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        c.severity === "Critical"
                          ? "bg-rose-600/30 text-rose-200 border border-rose-500/50"
                          : c.severity === "High"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {c.severity}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-amber-300 whitespace-nowrap">${c.refund_amount.toFixed(2)}</td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenClaimForItem({
                          order_id: c.order_id,
                          incident_id: c.incident_id,
                          serial_number: c.serial_number,
                          sku: c.sku,
                          carrier: c.carrier,
                          unit_price: Math.max(50, c.refund_amount || 120),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/25 hover:bg-blue-600/45 text-blue-300 border border-blue-500/40 text-[11px]"
                    >
                      <FilePlus2 className="w-3 h-3" /> Claim
                    </button>
                  </td>
                </tr>
              ))}
              {!complaints.length && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No serial-number complaints match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <Pagination
            page={complaintsPage}
            total={complaintsTotal}
            limit={10}
            onPageChange={onComplaintsPage}
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Order & Serial #</th>
                <th className="py-2 pr-3">Product & Category</th>
                <th className="py-2 pr-3">Status & Delay</th>
                <th className="py-2 pr-3">Carrier / Tier</th>
                <th className="py-2 pr-3">Payment / RTO</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2 text-right">Claim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {orders.map((o) => (
                <tr key={o.order_id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    <div className="font-semibold text-white">{o.order_id}</div>
                    <div className="font-mono text-[10px] text-cyan-300">{o.serial_number}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="text-slate-100">{o.product_name}</div>
                    <div className="text-[10px] text-slate-400">
                      {o.category} · {o.batch_id}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        o.status === "Delivered"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : o.status === "Delayed"
                          ? "bg-rose-500/20 text-rose-300"
                          : o.status === "In Transit"
                          ? "bg-blue-500/20 text-blue-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {o.status}
                      {o.delay_days > 0 ? ` (+${o.delay_days}d)` : ""}
                    </span>
                    {o.has_complaint === 1 && (
                      <div className="text-[10px] text-rose-300 mt-0.5">
                        {o.complaint_type || "Complaint"}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    {o.carrier} ({o.shipping_tier})
                    <div className="text-[10px] text-slate-400">
                      {o.delivery_days ? `${o.delivery_days}d total` : "Pending"}
                      {o.sla_breached === 1 ? " · SLA Breached" : ""}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    {o.payment_method}
                    {o.is_rto === 1 && <span className="ml-1 text-[10px] text-amber-300">(RTO)</span>}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-white whitespace-nowrap">${o.total_amount.toFixed(2)}</td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenClaimForItem({
                          order_id: o.order_id,
                          serial_number: o.serial_number,
                          sku: o.sku,
                          carrier: o.carrier,
                          unit_price: o.total_amount,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-blue-600/40 text-slate-300 hover:text-white border border-slate-700 text-[11px]"
                    >
                      <FilePlus2 className="w-3 h-3" /> Log Damage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={ordersPage} total={ordersTotal} limit={10} onPageChange={onOrdersPage} />
        </div>
      )}
    </section>
  );
}

function Pagination({
  page,
  total,
  limit,
  onPageChange,
}: {
  page: number;
  total: number;
  limit: number;
  onPageChange: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
      <span>
        Page {page} of {totalPages} ({total} records)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 disabled:opacity-40 hover:text-white"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 disabled:opacity-40 hover:text-white"
        >
          Next
        </button>
      </div>
    </div>
  );
}
