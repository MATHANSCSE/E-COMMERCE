"use client";

import { useCallback, useEffect, useState } from "react";
import { FilePlus2 } from "lucide-react";
import AgentChat, { type ChatItem } from "@/components/AgentChat";
import BlindSpotPanel from "@/components/BlindSpotPanel";
import CategoryChart from "@/components/CategoryChart";
import ClaimsTracker from "@/components/ClaimsTracker";
import DamageClaimModal from "@/components/DamageClaimModal";
import DelayChart from "@/components/DelayChart";
import DeliveryChart from "@/components/DeliveryChart";
import FilterBar from "@/components/FilterBar";
import HomeHero from "@/components/HomeHero";
import KpiCards from "@/components/KpiCards";
import Navbar, { type AppSection } from "@/components/Navbar";
import OrdersTable from "@/components/OrdersTable";
import ReportsView from "@/components/ReportsView";
import SettingsView from "@/components/SettingsView";
import StatusChart from "@/components/StatusChart";
import UrgentAlertsBanner from "@/components/UrgentAlertsBanner";
import {
  fetchAlerts,
  fetchBlindSpots,
  fetchCategories,
  fetchClaims,
  fetchComplaints,
  fetchDelays,
  fetchDeliveryTimes,
  fetchOrders,
  fetchOverview,
  sendChat,
  type AlertItem,
  type BlindSpotsResponse,
  type CategoriesResponse,
  type ClaimsResponse,
  type ComplaintRecord,
  type DashboardFilters,
  type DelaysResponse,
  type DeliveryTimesResponse,
  type OrderRecord,
  type OverviewResponse,
} from "@/lib/api";

const INITIAL_FILTERS: DashboardFilters = {
  start_date: "",
  end_date: "",
  category: "All",
  status: "All",
  carrier: "All",
  region: "All",
};

export default function DashboardPage() {
  const [activeSection, setActiveSection] = useState<AppSection>("home");
  const [filters, setFilters] = useState<DashboardFilters>(INITIAL_FILTERS);
  const [is3D, setIs3D] = useState(true);
  const [delayGroupBy, setDelayGroupBy] = useState("carrier");

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [deliveryTimes, setDeliveryTimes] = useState<DeliveryTimesResponse | null>(null);
  const [delays, setDelays] = useState<DelaysResponse | null>(null);
  const [categories, setCategories] = useState<CategoriesResponse | null>(null);
  const [blindSpots, setBlindSpots] = useState<BlindSpotsResponse | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [apiError, setApiError] = useState("");

  // Drill-down tables state
  const [tableTab, setTableTab] = useState<"orders" | "serials">("serials");
  const [search, setSearch] = useState("");
  const [onlyBlindSpots, setOnlyBlindSpots] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [complaintsPage, setComplaintsPage] = useState(1);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [complaintsTotal, setComplaintsTotal] = useState(0);

  // Warehouse Damage Claims state
  const [claims, setClaims] = useState<ClaimsResponse | null>(null);
  const [claimStatusFilter, setClaimStatusFilter] = useState("All");
  const [claimTypeFilter, setClaimTypeFilter] = useState("All");
  const [claimPrefill, setClaimPrefill] = useState<{
    order_id: string;
    incident_id?: string;
    serial_number: string;
    sku: string;
    carrier: string;
    unit_price: number;
  } | null>(null);

  // AI Agent Chat drawer state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      role: "assistant",
      content:
        "Hello! Ask me about **delivery delays**, **top categories**, **complained product serial numbers**, **hidden blind spots**, or **warehouse damage claims**.",
    },
  ]);

  const loadAnalytics = useCallback(async () => {
    try {
      setApiError("");
      const [ov, dt, dl, cat, bs, al] = await Promise.all([
        fetchOverview(filters),
        fetchDeliveryTimes(filters),
        fetchDelays(filters, delayGroupBy),
        fetchCategories(filters),
        fetchBlindSpots(filters),
        fetchAlerts(filters),
      ]);
      setOverview(ov);
      setDeliveryTimes(dt);
      setDelays(dl);
      setCategories(cat);
      setBlindSpots(bs);
      setAlerts(al.alerts);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to connect to backend API (port 8000)");
    }
  }, [filters, delayGroupBy]);

  const loadTables = useCallback(async () => {
    try {
      const [ordRes, compRes] = await Promise.all([
        fetchOrders(filters, ordersPage, search, onlyBlindSpots),
        fetchComplaints(filters, complaintsPage, search),
      ]);
      setOrders(ordRes.items);
      setOrdersTotal(ordRes.total);
      setComplaints(compRes.items);
      setComplaintsTotal(compRes.total);
    } catch {
      // Errors surfaced by main analytics banner
    }
  }, [filters, ordersPage, complaintsPage, search, onlyBlindSpots]);

  const loadClaims = useCallback(async () => {
    try {
      const res = await fetchClaims(claimStatusFilter, claimTypeFilter);
      setClaims(res);
    } catch {
      // Ignore if backend unreachable
    }
  }, [claimStatusFilter, claimTypeFilter]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const handleFilterChange = (next: DashboardFilters) => {
    setOrdersPage(1);
    setComplaintsPage(1);
    setFilters(next);
  };

  const handleSendChat = async (question: string) => {
    setChatOpen(true);
    const userMsg: ChatItem = { role: "user", content: question };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatLoading(true);
    try {
      const res = await sendChat(
        question,
        nextHistory.map((m) => ({ role: m.role, content: m.content })),
        filters
      );
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          toolsUsed: res.tools_used,
          followups: res.suggested_followups,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Could not reach backend /api/chat: ${err instanceof Error ? err.message : "Unknown error"}`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const openQuickNewClaim = () => {
    const first = complaints[0] || orders[0];
    setClaimPrefill({
      order_id: first?.order_id || "ORD-1001",
      incident_id: "incident_id" in (first || {}) ? (first as ComplaintRecord).incident_id : undefined,
      serial_number: first?.serial_number || "SN-EL-2026-10001",
      sku: first?.sku || "SKU-EL-101",
      carrier: first?.carrier || "BlueDart",
      unit_price: 149,
    });
  };

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-[1600px] mx-auto pb-24">
      <Navbar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        is3D={is3D}
        onToggle3D={() => setIs3D((v) => !v)}
        onOpenChat={() => setChatOpen(true)}
        alertCount={alerts.length}
      />

      {apiError && (
        <div className="mb-4 p-3 rounded-xl bg-rose-950/70 border border-rose-500/50 text-xs text-rose-200">
          Backend connection error: {apiError}. Make sure FastAPI is running on <code>http://localhost:8000</code>.
        </div>
      )}

      <main className="w-full min-w-0">
        {activeSection === "home" && (
          <>
            <HomeHero
              onNavigate={setActiveSection}
              onOpenChat={() => setChatOpen(true)}
              onOpenSerials={() => {
                setTableTab("serials");
                setActiveSection("orders");
              }}
              onOpenNewClaim={openQuickNewClaim}
            />
            <UrgentAlertsBanner alerts={alerts} onAskAgent={handleSendChat} />
            <KpiCards data={overview} />
          </>
        )}

        {activeSection === "analytics" && (
          <>
            <FilterBar
              filters={filters}
              onChange={handleFilterChange}
              onReset={() => handleFilterChange(INITIAL_FILTERS)}
            />
            <KpiCards data={overview} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-4">
              <StatusChart
                data={overview}
                is3D={is3D}
                onSelectStatus={(s) =>
                  handleFilterChange({ ...filters, status: filters.status === s ? "All" : s })
                }
              />
              <DeliveryChart data={deliveryTimes} is3D={is3D} />
              <DelayChart
                data={delays}
                groupBy={delayGroupBy}
                onChangeGroupBy={setDelayGroupBy}
                is3D={is3D}
              />
              <CategoryChart
                data={categories}
                is3D={is3D}
                onSelectCategory={(c) =>
                  handleFilterChange({ ...filters, category: filters.category === c ? "All" : c })
                }
              />
            </div>
          </>
        )}

        {activeSection === "orders" && (
          <>
            <FilterBar
              filters={filters}
              onChange={handleFilterChange}
              onReset={() => handleFilterChange(INITIAL_FILTERS)}
            />
            <OrdersTable
              activeTab={tableTab}
              onChangeTab={setTableTab}
              orders={orders}
              ordersTotal={ordersTotal}
              ordersPage={ordersPage}
              onOrdersPage={setOrdersPage}
              onlyBlindSpots={onlyBlindSpots}
              onToggleBlindSpots={() => {
                setOrdersPage(1);
                setOnlyBlindSpots((v) => !v);
              }}
              complaints={complaints}
              complaintsTotal={complaintsTotal}
              complaintsPage={complaintsPage}
              onComplaintsPage={setComplaintsPage}
              search={search}
              onSearchChange={(val) => {
                setOrdersPage(1);
                setComplaintsPage(1);
                setSearch(val);
              }}
              onOpenClaimForItem={(prefill) => setClaimPrefill(prefill)}
            />
          </>
        )}

        {activeSection === "warehouse" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">Warehouse Blind-Spots & Damage Claims</h2>
                <p className="text-xs text-slate-400">
                  Audit silent failures, faulty batches, and manage 7-step damage photo evidence claims
                </p>
              </div>
              <button
                type="button"
                onClick={openQuickNewClaim}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold emerald-glow-btn text-slate-950"
              >
                <FilePlus2 className="w-4 h-4" /> Log New Damage Claim
              </button>
            </div>
            <UrgentAlertsBanner alerts={alerts} onAskAgent={handleSendChat} />
            <BlindSpotPanel data={blindSpots} onAskAgent={handleSendChat} />
            <ClaimsTracker
              data={claims}
              statusFilter={claimStatusFilter}
              typeFilter={claimTypeFilter}
              onChangeStatusFilter={setClaimStatusFilter}
              onChangeTypeFilter={setClaimTypeFilter}
              onRefresh={() => {
                loadClaims();
                loadAnalytics();
              }}
              onAskAgent={handleSendChat}
            />
          </>
        )}

        {activeSection === "reports" && (
          <ReportsView
            overview={overview}
            blindSpots={blindSpots}
            claims={claims}
            complaints={complaints}
            onAskAgent={handleSendChat}
          />
        )}

        {activeSection === "settings" && (
          <SettingsView
            is3D={is3D}
            onToggle3D={() => setIs3D((v) => !v)}
            onResetFilters={() => handleFilterChange(INITIAL_FILTERS)}
          />
        )}
      </main>

      {/* Collapsible Floating AI Chat Button & Drawer */}
      <AgentChat
        isOpen={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        messages={messages}
        loading={chatLoading}
        filters={filters}
        onSend={handleSendChat}
      />

      {claimPrefill && (
        <DamageClaimModal
          prefill={claimPrefill}
          onClose={() => setClaimPrefill(null)}
          onCreated={() => {
            loadClaims();
            loadAnalytics();
          }}
        />
      )}
    </div>
  );
}
