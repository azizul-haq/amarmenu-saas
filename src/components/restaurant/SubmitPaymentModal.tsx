import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Send,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
} from "lucide-react";
import { submitSubscriptionPayment } from "../../services/subscriptionService";
import { formatCurrency, copyToClipboard } from "../../utils/helpers";

interface SubmitPaymentModalProps {
  restaurantId: string;
  currentPlan?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const PLANS = [
  {
    code: "starter",
    name: "Starter",
    monthly: 1499,
    yearly: 14388,
    features: "Up to 15 tables, 5 staff, Custom Logo, QR ordering, bKash/Nagad",
  },
  {
    code: "growth",
    name: "Growth",
    monthly: 2999,
    yearly: 28788,
    features: "Up to 50 tables, 15 staff, KDS, Delivery Role, NBR VAT, Shift Management",
  },
  {
    code: "enterprise",
    name: "Enterprise",
    monthly: 5999,
    yearly: 57588,
    features: "Unlimited tables & staff, Manager PIN Void, Tamper Audit, CSV Export",
  },
] as const;

export const SubmitPaymentModal: React.FC<SubmitPaymentModalProps> = ({
  restaurantId,
  currentPlan = "growth",
  onClose,
  onSuccess,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<"starter" | "growth" | "enterprise">(
    (currentPlan as "starter" | "growth" | "enterprise") || "growth"
  );
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad" | "bank_transfer">("bkash");
  const [transactionId, setTransactionId] = useState<string>("");
  const [senderNumber, setSenderNumber] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedMerchant, setCopiedMerchant] = useState<"bkash" | "nagad" | null>(null);

  const planInfo = PLANS.find((p) => p.code === selectedPlan) || PLANS[1];
  const payableAmount = billingCycle === "yearly" ? planInfo.yearly : planInfo.monthly;

  const handleCopyMerchant = async (channel: "bkash" | "nagad", number: string) => {
    const ok = await copyToClipboard(number);
    if (ok) {
      setCopiedMerchant(channel);
      setTimeout(() => setCopiedMerchant(null), 1800);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!transactionId.trim()) {
      setError("Transaction ID (TrxID) is required.");
      return;
    }

    if (senderNumber && !/^(\+8801|01)[3-9]\d{8}$/.test(senderNumber.trim())) {
      setError("Please enter a valid 11-digit Bangladeshi mobile number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitSubscriptionPayment({
        restaurantId,
        planCode: selectedPlan,
        billingCycle,
        paymentMethod,
        transactionId: transactionId.trim(),
        senderNumber: senderNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      if (res.success && res.data) {
        setSuccessMessage(
          `Payment submitted! Invoice #${res.data.invoice_number} is pending Super Admin verification.`
        );
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 2000);
      } else {
        setError(res.error || "Failed to submit payment. Please verify your details.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error submitting payment");
    } finally {
      setSubmitting(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Fixed Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-center gap-3">
            <img
              src="/favicon.svg"
              alt="AmarMenu"
              className="w-10 h-10 rounded-xl shadow-sm flex-shrink-0"
            />
            <div>
              <h3 className="font-bold text-base text-slate-900 tracking-tight leading-tight">
                Manual Payment &amp; TrxID Verification
              </h3>
              <p className="text-xs text-slate-600">
                Send via bKash, Nagad, or bank transfer and submit your TrxID
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus:outline-none"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body + Fixed Footer */}
        {successMessage ? (
          <div className="overflow-y-auto px-6 py-10 flex-1 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h4 className="font-bold text-slate-900 text-lg tracking-tight">Payment Received</h4>
            <p className="text-sm text-slate-600">{successMessage}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            {/* Scrollable Body */}
            <div className="overflow-y-auto px-6 py-5 flex-1 space-y-4">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left Column: Plan & Summary */}
                <div className="md:col-span-5 space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                      1. Choose Plan
                    </label>
                    <div className="space-y-2">
                      {PLANS.map((plan) => {
                        const isSelected = selectedPlan === plan.code;
                        return (
                          <button
                            key={plan.code}
                            type="button"
                            onClick={() => setSelectedPlan(plan.code)}
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-left transition-all flex items-center justify-between focus:outline-none ${
                              isSelected
                                ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                                : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                            }`}
                          >
                            <span className="font-bold text-sm text-slate-900">{plan.name}</span>
                            <span className="text-xs font-bold text-slate-900 tabular-nums">
                              {formatCurrency(billingCycle === "yearly" ? plan.yearly / 12 : plan.monthly)}
                              <span className="text-[10px] text-slate-600 font-normal">/mo</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
                      {planInfo.features}
                    </p>
                  </div>

                  {/* Billing Cycle Toggle */}
                  <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setBillingCycle("monthly")}
                      className={`flex-1 py-1.5 rounded-lg text-center transition-colors focus:outline-none ${
                        billingCycle === "monthly"
                          ? "bg-white text-slate-900 font-bold shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle("yearly")}
                      className={`flex-1 py-1.5 rounded-lg text-center transition-colors flex items-center justify-center gap-1.5 focus:outline-none ${
                        billingCycle === "yearly"
                          ? "bg-white text-slate-900 font-bold shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>Yearly</span>
                      <span className="bg-emerald-100 text-emerald-700 text-[10px] font-semibold px-1.5 py-0.5 rounded-md">
                        Save 20%
                      </span>
                    </button>
                  </div>

                  {/* Total Payable Summary */}
                  <div className="p-3.5 rounded-xl bg-orange-50/40 border border-orange-200/70 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider block">
                        Total Payable
                      </span>
                      <span className="text-[11px] text-slate-600 capitalize">
                        {planInfo.name} • {billingCycle}
                      </span>
                    </div>
                    <span className="text-lg font-black text-slate-900 tracking-tight tabular-nums">
                      {formatCurrency(payableAmount)}
                    </span>
                  </div>
                </div>

                {/* Right Column: Merchant Numbers & Verification Details */}
                <div className="md:col-span-7 space-y-3.5">
                  {/* Merchant Numbers with 1-Click Copy */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                      Send Exact Amount to Merchant Account
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-[#E2136E] block text-[11px]">
                            bKash (Merchant)
                          </span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            01700-000000
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyMerchant("bkash", "01700000000")}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition-colors shrink-0 focus:outline-none"
                          title="Copy bKash merchant number"
                        >
                          {copiedMerchant === "bkash" ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-[#F7941D] block text-[11px]">
                            Nagad (Merchant)
                          </span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            01800-000000
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyMerchant("nagad", "01800000000")}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition-colors shrink-0 focus:outline-none"
                          title="Copy Nagad merchant number"
                        >
                          {copiedMerchant === "nagad" ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Payment Channel Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                      2. Verification Details
                    </label>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("bkash")}
                        className={`py-2 px-3 rounded-lg border font-semibold text-center transition-all focus:outline-none ${
                          paymentMethod === "bkash"
                            ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        bKash
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("nagad")}
                        className={`py-2 px-3 rounded-lg border font-semibold text-center transition-all focus:outline-none ${
                          paymentMethod === "nagad"
                            ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        Nagad
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("bank_transfer")}
                        className={`py-2 px-3 rounded-lg border font-semibold text-center transition-all focus:outline-none ${
                          paymentMethod === "bank_transfer"
                            ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        Bank / Other
                      </button>
                    </div>
                  </div>

                  {/* TrxID */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Transaction ID (TrxID) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                      placeholder="e.g. 9JK82HF4A2"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono uppercase text-xs text-slate-900 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  {/* Sender Mobile & Notes Sub-Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Sender Mobile (Optional)
                      </label>
                      <input
                        type="tel"
                        value={senderNumber}
                        onChange={(e) => setSenderNumber(e.target.value)}
                        placeholder="01712345678"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Notes / Reference (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Personal bKash"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !transactionId}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white shadow-sm text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Payment for Verification</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
