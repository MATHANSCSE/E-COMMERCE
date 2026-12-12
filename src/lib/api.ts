export interface DashboardFilters {
  start_date: string;
  end_date: string;
  category: string;
  status: string;
  carrier: string;
  region: string;
}

export interface OverviewResponse {
  kpis: {
    total_orders: number;
    on_time_rate: number;
    avg_delivery_days: number;
    delayed_orders: number;
    delay_rate: number;
    total_revenue: number;
    net_retained_revenue: number;
    damaged_orders: number;
    complaint_orders: number;
    rto_orders: number;
    sla_breached_orders: number;
  };
  status_breakdown: Array<{
    status: string;
    count: number;
    percentage: number;
    revenue: number;
  }>;
}

export interface DeliveryTimesResponse {
  buckets: Array<{ bucket: string; count: number }>;
  trend: Array<{
    week: string;
    actual_days: number;
    estimated_days: number;
    warehouse_days: number;
    transit_days: number;
    orders: number;
  }>;
  routes: Array<{
    origin_hub: string;
    destination_city: string;
    destination_region: string;
    order_count: number;
    avg_delivery_days: number;
    delayed_count: number;
    damaged_count: number;
    delay_rate: number;
  }>;
}

export interface DelaysResponse {
  group_by: string;
  items: Array<{
    label: string;
    total_orders: number;
    delayed_orders: number;
    delay_rate: number;
    avg_delay_days: number;
    avg_delivery_days: number;
    top_reason: string;
  }>;
  by_reason: Array<{
    reason: string;
    count: number;
    percentage: number;
    avg_delay_days: number;
  }>;
}

export interface CategoriesResponse {
  sort_by: string;
  categories: Array<{
    category: string;
    order_count: number;
    revenue: number;
    delayed_orders: number;
    delay_rate: number;
    damaged_orders: number;
    damage_rate: number;
    complaint_orders: number;
    avg_delivery_days: number;
  }>;
}

export interface BlindSpotsResponse {
  silent_failures: {
    on_time_orders: number;
    on_time_but_damaged_count: number;
    silent_failure_rate: number;
    by_carrier: Array<{
      carrier: string;
      on_time_total: number;
      on_time_damaged: number;
      silent_failure_rate: number;
    }>;
  };
  lag_split: {
    avg_warehouse_processing_days: number;
    avg_carrier_transit_days: number;
  };
  rto_analysis: {
    cod_orders: number;
    cod_rto_orders: number;
    cod_rto_rate: number;
    prepaid_rto_rate: number;
    total_rto_shipping_cost: number;
    by_region: Array<{
      region: string;
      cod_orders: number;
      rto_orders: number;
      rto_cost: number;
      rto_rate: number;
    }>;
  };
  sla_breaches: {
    sla_breached_orders: number;
    sla_breach_rate: number;
    by_tier: Array<{
      shipping_tier: string;
      delivered_count: number;
      breached_count: number;
      breach_rate: number;
      avg_actual_days: number;
      avg_promised_days: number;
    }>;
  };
  revenue_leakage: {
    gross_revenue: number;
    cancelled_amount: number;
    refund_leakage: number;
    rto_shipping_cost: number;
    warehouse_loss: number;
    settled_recovery: number;
    unsettled_warehouse_loss: number;
    net_retained_revenue: number;
  };
  faulty_batches: Array<{
    batch_id: string;
    category: string;
    total_units: number;
    incident_units: number;
    damaged_units: number;
    defect_rate: number;
  }>;
  return_reasons: Array<{ reason: string; count: number }>;
}

export interface AlertItem {
  id: string;
  severity: "critical" | "warning" | string;
  title: string;
  message: string;
}

export interface OrderRecord {
  order_id: string;
  order_date: string;
  status: string;
  category: string;
  sku: string;
  product_name: string;
  serial_number: string;
  batch_id: string;
  total_amount: number;
  carrier: string;
  shipping_tier: string;
  payment_method: string;
  is_rto: number;
  return_reason: string;
  destination_city: string;
  destination_region: string;
  delay_reason: string;
  delivery_days: number | null;
  delay_days: number;
  sla_breached: number;
  is_delayed: number;
  has_complaint: number;
  is_damaged: number;
  complaint_type: string | null;
  complaint_severity: string | null;
  refund_amount: number | null;
}

export interface ComplaintRecord {
  incident_id: string;
  order_id: string;
  serial_number: string;
  sku: string;
  batch_id: string;
  complaint_type: string;
  damage_stage: string;
  severity: string;
  resolution_status: string;
  refund_amount: number;
  complaint_notes: string;
  reported_at: string;
  product_name: string;
  category: string;
  carrier: string;
  destination_region: string;
  order_status: string;
  is_delayed: number;
  is_damaged: number;
}

export interface DamageClaim {
  claim_id: string;
  order_id: string;
  incident_id: string | null;
  serial_number: string;
  barcode: string;
  invoice_number: string;
  photo_evidence_url: string | null;
  damage_type: string;
  damaged_quantity: number;
  estimated_loss_amount: number;
  claim_type: string;
  responsible_party: string;
  claim_report_url: string | null;
  submitted_date: string | null;
  claim_reference_number: string | null;
  claim_status: string;
  settled_amount: number;
  created_at: string;
  updated_at: string;
  product_name?: string;
  category?: string;
  carrier?: string;
}

export interface ClaimsResponse {
  summary: {
    total_claims: number;
    total_damaged_qty: number;
    total_financial_loss: number;
    total_settled_amount: number;
    open_claims: number;
    settled_claims: number;
    recovery_rate: number;
  };
  items: DamageClaim[];
}

export interface ChatResponse {
  reply: string;
  tools_used: Array<{ tool: string; args: Record<string, unknown> }>;
  suggested_followups: string[];
  mode?: string;
}

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function toQueryString(filters: Partial<DashboardFilters>, extra?: Record<string, string | number | boolean>): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v && v !== "All") params.set(k, v);
  });
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
    });
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const fetchOverview = (f: DashboardFilters) =>
  apiFetch<OverviewResponse>(`/api/analytics/overview${toQueryString(f)}`);

export const fetchDeliveryTimes = (f: DashboardFilters) =>
  apiFetch<DeliveryTimesResponse>(`/api/analytics/delivery-times${toQueryString(f)}`);

export const fetchDelays = (f: DashboardFilters, groupBy = "carrier") =>
  apiFetch<DelaysResponse>(`/api/analytics/delays${toQueryString(f, { group_by: groupBy })}`);

export const fetchCategories = (f: DashboardFilters, sortBy = "revenue") =>
  apiFetch<CategoriesResponse>(`/api/analytics/categories${toQueryString(f, { sort_by: sortBy })}`);

export const fetchBlindSpots = (f: DashboardFilters) =>
  apiFetch<BlindSpotsResponse>(`/api/analytics/blind-spots${toQueryString(f)}`);

export const fetchAlerts = (f: DashboardFilters) =>
  apiFetch<{ alerts: AlertItem[] }>(`/api/analytics/alerts${toQueryString(f)}`);

export const fetchOrders = (f: DashboardFilters, page = 1, search = "", onlyBlindSpots = false) =>
  apiFetch<{ page: number; limit: number; total: number; items: OrderRecord[] }>(
    `/api/orders${toQueryString(f, { page, limit: 10, search, only_blind_spots: onlyBlindSpots })}`
  );

export const fetchComplaints = (f: DashboardFilters, page = 1, serialNumber = "", complaintType = "All") =>
  apiFetch<{ page: number; limit: number; total: number; items: ComplaintRecord[] }>(
    `/api/complaints${toQueryString(f, {
      page,
      limit: 10,
      serial_number: serialNumber,
      complaint_type: complaintType,
    })}`
  );

export const fetchClaims = (claimStatus = "All", claimType = "All", search = "") =>
  apiFetch<ClaimsResponse>(
    `/api/claims${toQueryString({}, { claim_status: claimStatus, claim_type: claimType, search })}`
  );

export const uploadEvidencePhoto = async (file: File) => {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/claims/upload-evidence`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ filename: string; photo_evidence_url: string; bytes: number }>;
};

export const createClaim = (payload: Record<string, unknown>) =>
  apiFetch<{ claim: DamageClaim }>("/api/claims", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const updateClaimStatus = (claimId: string, payload: Record<string, unknown>) =>
  apiFetch<{ claim: DamageClaim }>(`/api/claims/${claimId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const fetchClaimReport = (claimId: string) =>
  apiFetch<Record<string, unknown>>(`/api/claims/${claimId}/report`);

export const sendChat = (
  message: string,
  history: Array<{ role: string; content: string }>,
  filters: DashboardFilters
) =>
  apiFetch<ChatResponse>("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history, filters }),
  });
