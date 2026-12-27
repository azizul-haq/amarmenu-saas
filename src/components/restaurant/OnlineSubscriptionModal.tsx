import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  CreditCard,
  Zap,
  AlertTriangle,
  Smartphone,
  ShieldCheck,
  Check,
  Loader2,
} from "lucide-react";
import { renewSubscriptionOnline } from "../../services/subscriptionService";
import { formatCurrency } from "../../utils/helpers";

interface OnlineSubscriptionModalProps {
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
    features: "Up to 15 tables, 5 staff, Custom Logo, QR menu, bKash/Nagad/Cards",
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

export const OnlineSubscriptionModal: React.FC<OnlineSubscriptionModalProps> = ({
  restaurantId,
  currentPlan = "growth",
  onClose,
  onSuccess,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<"starter" | "growth" | "enterprise">(
    (currentPlan as "starter" | "growth" | "enterprise") || "growth"
  );
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad" | "sslcommerz">("bkash");

  // Gateway Simulation Fields
  const [mobileNumber, setMobileNumber] = useState<string>("01712345678");
  const [otp, setOtp] = useState<string>("123456");
  const [pin, setPin] = useState<string>("****");
  const [cardNumber, setCardNumber] = useState<string>("4242 •••• •••• 4242");
  const [cardExpiry, setCardExpiry] = useState<string>("12/28");
  const [cardCvv, setCardCvv] = useState<string>("123");

  const [processing, setProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    invoice_number: string;
    amount: number;
    plan_code: string;
  } | null>(null);

  const planInfo = PLANS.find((p) => p.code === selectedPlan) || PLANS[1];
  const payableAmount = billingCycle === "yearly" ? planInfo.yearly : planInfo.monthly;

  const handlePayAndActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setProcessing(true);

    try {
      const prefix = paymentMethod === "bkash" ? "BKS" : paymentMethod === "nagad" ? "NGD" : "SSLCZ";
      const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
      const gatewayTrxId = `${prefix}-${Date.now().toString().slice(-6)}${randomSuffix}`;

      const res = await renewSubscriptionOnline({
        restaurantId,
        planCode: selectedPlan,
        billingCycle,
        paymentMethod,
        gatewayTrxId,
        amount: payableAmount,
      });

      if (res.success && res.data) {
        setSuccessData({
          invoice_number: res.data.invoice_number,
          amount: res.data.amount,
          plan_code: res.data.plan_code,
        });
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 2200);
      } else {
        setError(res.error || "Failed to renew subscription online.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error processing online payment");
    } finally {
      setProcessing(false);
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
                Instant Online Subscription Renewal
              </h3>
              <p className="text-xs text-slate-600">
                Immediate activation and official paid invoice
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
        {successData ? (
          <div className="overflow-y-auto px-6 py-10 flex-1 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <Check className="w-7 h-7 stroke-[3]" />
            </div>
            <h4 className="font-bold text-slate-900 text-lg tracking-tight">
              Subscription Activated &amp; Paid
            </h4>
            <p className="text-sm text-slate-600">
              Invoice <strong className="font-mono">#{successData.invoice_number}</strong> for{" "}
              <span className="text-emerald-700 font-bold tabular-nums">
                {formatCurrency(successData.amount)}
              </span>{" "}
              has been marked as <strong>PAID</strong>.
            </p>
            <div className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 inline-block font-mono">
              Refreshing dashboard...
            </div>
          </div>
        ) : (
          <form onSubmit={handlePayAndActivate} className="flex flex-col flex-1 min-h-0">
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
                      1. Select Plan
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

                {/* Right Column: Payment Details */}
                <div className="md:col-span-7 space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                      2. Payment Method
                    </label>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("bkash")}
                        className={`py-2 px-2.5 rounded-lg border font-semibold text-center flex flex-col items-center justify-center gap-1 transition-all focus:outline-none ${
                          paymentMethod === "bkash"
                            ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        <Smartphone className="w-4 h-4 text-[#E2136E]" />
                        <span>bKash</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("nagad")}
                        className={`py-2 px-2.5 rounded-lg border font-semibold text-center flex flex-col items-center justify-center gap-1 transition-all focus:outline-none ${
                          paymentMethod === "nagad"
                            ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        <Smartphone className="w-4 h-4 text-[#F7941D]" />
                        <span>Nagad</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("sslcommerz")}
                        className={`py-2 px-2.5 rounded-lg border font-semibold text-center flex flex-col items-center justify-center gap-1 transition-all focus:outline-none ${
                          paymentMethod === "sslcommerz"
                            ? "border-orange-600 bg-orange-50/60 text-orange-950 ring-1 ring-orange-600"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-slate-700" />
                        <span>Card / SSL</span>
                      </button>
                    </div>
                  </div>

                  {/* Gateway Fields */}
                  {paymentMethod === "bkash" || paymentMethod === "nagad" ? (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                      <div className="flex items-center justify-between text-slate-800 font-semibold">
                        <span>
                          {paymentMethod === "bkash" ? "bKash Online Checkout" : "Nagad Payment Gateway"}
                        </span>
                        <span className="text-[10px] font-medium text-slate-600 bg-slate-200/70 px-2 py-0.5 rounded">
                          Test Mode
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Wallet Account Number
                        </label>
                        <input
                          type="text"
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                          placeholder="017XXXXXXXX (Test wallet)"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            OTP Verification
                          </label>
                          <input
                            type="text"
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                            placeholder="6-digit OTP"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Wallet PIN
                          </label>
                          <input
                            type="password"
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                            placeholder="4-digit PIN"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                      <div className="flex items-center justify-between text-slate-800 font-semibold">
                        <span>SSLCommerz Card Gateway</span>
                        <span className="text-[10px] font-medium text-slate-600 bg-slate-200/70 px-2 py-0.5 rounded">
                          Test Mode
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Card Number
                        </label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                          placeholder="4242 •••• •••• 4242"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Expiry
                          </label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                            placeholder="MM/YY"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            CVV / CVC
                          </label>
                          <input
                            type="password"
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                            placeholder="123"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Security Note */}
                  <div className="flex items-center gap-2 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0" />
                    <span>
                      Immediate activation: an official paid invoice is issued instantly upon payment.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={processing}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white shadow-sm text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none tabular-nums"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>Pay {formatCurrency(payableAmount)} &amp; Activate</span>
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
