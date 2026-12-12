"use client";

import { useState } from "react";
import { CheckCircle2, Upload, X } from "lucide-react";
import { createClaim, uploadEvidencePhoto } from "@/lib/api";

interface DamageClaimModalProps {
  prefill: {
    order_id: string;
    incident_id?: string;
    serial_number: string;
    sku: string;
    carrier: string;
    unit_price: number;
  } | null;
  onClose: () => void;
  onCreated: () => void;
}

const STEPS = [
  "1. Detection",
  "2. Photo Evidence",
  "3. Inspection & Loss",
  "4. Claim Type",
  "5. Report & Submit",
];

export default function DamageClaimModal({ prefill, onClose, onCreated }: DamageClaimModalProps) {
  const [step, setStep] = useState(1);
  const [orderId, setOrderId] = useState(prefill?.order_id || "");
  const [serialNumber, setSerialNumber] = useState(prefill?.serial_number || "");
  const [barcode, setBarcode] = useState(`BC-${prefill?.sku?.replace("SKU-", "") || "WH"}-9012`);
  const [invoiceNumber, setInvoiceNumber] = useState("INV-2026-8841");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const [damageType, setDamageType] = useState("Crushed Box");
  const [damagedQty, setDamagedQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(prefill?.unit_price || 149);
  const [handlingCost, setHandlingCost] = useState(15);

  const [claimType, setClaimType] = useState<"Supplier Claim" | "Transporter Claim" | "Insurance Claim">(
    "Transporter Claim"
  );
  const [responsibleParty, setResponsibleParty] = useState(prefill?.carrier || "BlueDart");
  const [submittedDate, setSubmittedDate] = useState("2026-12-12");
  const [refNumber, setRefNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!prefill) return null;

  const estimatedLoss = Number((damagedQty * unitPrice + handlingCost).toFixed(2));

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const res = await uploadEvidencePhoto(file);
      setPhotoUrl(res.photo_evidence_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError("");
    try {
      await createClaim({
        order_id: orderId,
        incident_id: prefill.incident_id || null,
        serial_number: serialNumber,
        barcode,
        invoice_number: invoiceNumber,
        photo_evidence_url: photoUrl || null,
        damage_type: damageType,
        damaged_quantity: damagedQty,
        unit_price: unitPrice,
        handling_cost: handlingCost,
        estimated_loss_amount: estimatedLoss,
        claim_type: claimType,
        responsible_party: responsibleParty,
        submitted_date: refNumber ? submittedDate : null,
        claim_reference_number: refNumber || null,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create claim");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-3d-card rounded-2xl w-full max-w-xl p-5 border border-blue-500/35">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-white">Warehouse Damage Claim Wizard</h3>
            <p className="text-xs text-slate-400">7-step evidence, financial loss calculation & claim submission</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx + 1)}
              className={`text-[11px] px-2.5 py-1 rounded-lg whitespace-nowrap border transition ${
                step === idx + 1
                  ? "bg-blue-600 text-white border-blue-400"
                  : step > idx + 1
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                  : "bg-slate-900 text-slate-400 border-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-xs text-rose-200">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="text-slate-300">Order ID (Damage Detection)</span>
              <input
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </label>
            <label className="block">
              <span className="text-slate-300">Product Serial Number</span>
              <input
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-rose-300 font-mono"
              />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-300">Warehouse Barcode</span>
                <input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">Invoice Number</span>
                <input
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-slate-300">Upload Damaged Product Photo (JPEG / PNG / WebP)</span>
              <div className="mt-1 flex items-center gap-3 p-3 rounded-xl border border-dashed border-slate-700 bg-slate-900/60">
                <Upload className="w-4 h-4 text-blue-400" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  className="text-xs text-slate-300"
                />
                {uploading && <span className="text-blue-300">Uploading...</span>}
              </div>
              {photoUrl && (
                <p className="mt-1 text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Evidence uploaded: {photoUrl}
                </p>
              )}
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="text-slate-300">Damage Type</span>
              <select
                value={damageType}
                onChange={(e) => setDamageType(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              >
                <option>Crushed Box</option>
                <option>Water Damage</option>
                <option>Broken Seal</option>
                <option>Manufacturing Defect</option>
                <option>Transit Impact</option>
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-slate-300">Damaged Qty</span>
                <input
                  type="number"
                  min={1}
                  value={damagedQty}
                  onChange={(e) => setDamagedQty(Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">Unit Price ($)</span>
                <input
                  type="number"
                  min={0}
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">Handling ($)</span>
                <input
                  type="number"
                  min={0}
                  value={handlingCost}
                  onChange={(e) => setHandlingCost(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex justify-between items-center">
              <span className="text-amber-200 font-medium">Calculated Total Financial Loss:</span>
              <span className="text-lg font-bold text-amber-300">${estimatedLoss.toFixed(2)}</span>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="text-slate-300">Claim Type Selection</span>
              <select
                value={claimType}
                onChange={(e) => setClaimType(e.target.value as typeof claimType)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              >
                <option value="Supplier Claim">Supplier Claim</option>
                <option value="Transporter Claim">Transporter Claim</option>
                <option value="Insurance Claim">Insurance Claim</option>
              </select>
            </label>
            <label className="block">
              <span className="text-slate-300">Responsible Party (Supplier / Carrier / Insurer)</span>
              <input
                value={responsibleParty}
                onChange={(e) => setResponsibleParty(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </label>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
              <div className="font-semibold text-white">Claim Report Preview</div>
              <div className="text-slate-300">Order: {orderId} · Serial: {serialNumber}</div>
              <div className="text-slate-300">Barcode: {barcode} · Invoice: {invoiceNumber}</div>
              <div className="text-slate-300">Damage: {damageType} (Qty: {damagedQty}) · Total Loss: <strong className="text-amber-300">${estimatedLoss}</strong></div>
              <div className="text-slate-300">Claim: {claimType} → {responsibleParty}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-300">Submission Date (Optional)</span>
                <input
                  type="date"
                  value={submittedDate}
                  onChange={(e) => setSubmittedDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">External Reference # (Optional)</span>
                <input
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  placeholder="e.g. REF-TRN-202699"
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </label>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            disabled={step <= 1}
            onClick={() => setStep((s) => s - 1)}
            className="px-3 py-1.5 rounded-xl text-xs bg-slate-800 text-slate-300 disabled:opacity-40"
          >
            Back
          </button>
          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
            >
              Next Step
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
            >
              {submitting ? "Saving Claim..." : "Generate Report & Create Claim"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
