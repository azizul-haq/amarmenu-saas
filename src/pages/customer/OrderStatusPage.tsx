import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  CheckCircle,
  Clock,
  UtensilsCrossed,
  Bell,
  XCircle,
  ArrowLeft,
  Phone,
  MapPin,
  FileText,
  Copy,
  Check,
  RefreshCw,
  CreditCard,
  Printer,
  Sparkles,
  Banknote,
  CheckCircle2,
  Smartphone,
} from "lucide-react";
import { getCustomerOrder } from "../../services/restaurantService";
import { selectCustomerCashPayment } from "../../services/onlinePaymentService";
import type { Order, OrderItem } from "../../config/supabase";
import { formatCurrency, formatDateTime, copyToClipboard } from "../../utils/helpers";
import { Card, Button, Loading } from "../../components/ui";
import { OnlinePaymentModal } from "../../components/customer/OnlinePaymentModal";

const OrderStatusPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();

  const [order, setOrder] = useState<(Order & { items: OrderItem[] }) | null>(null);
  const [restaurant, setRestaurant] = useState<{
    name: string;
    name_bn?: string;
    slug: string;
    phone?: string;
    address?: string;
    logo_url?: string;
    vat_bin_no?: string;
    currency: string;
    currency_symbol: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [copied, setCopied] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [cashSelected, setCashSelected] = useState<boolean>(false);
  const [cashSelecting, setCashSelecting] = useState<boolean>(false);

  const fetchStatus = async () => {
    if (!orderId) return;

    const res = await getCustomerOrder(orderId);
    if (res.found && res.order && res.restaurant) {
      setOrder(res.order);
      setRestaurant(res.restaurant);
      if (res.order.payment_method === "cash") {
        setCashSelected(true);
      }
      setError(null);
    } else {
      setError(res.error || "Order not found");
    }
    setLoading(false);
  };

  const handleSelectCash = async () => {
    if (!orderId) return;
    setCashSelecting(true);
    await selectCustomerCashPayment(orderId);
    setCashSelected(true);
    setCashSelecting(false);
    fetchStatus();
  };

  useEffect(() => {
    fetchStatus();

    // Polling interval (every 4s) until completed or cancelled
    const interval = setInterval(() => {
      if (order?.status !== "completed" && order?.status !== "cancelled" && order?.status !== "rejected") {
        fetchStatus();
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [orderId, order?.status]);

  const handleCopyOrderNumber = async () => {
    if (!order?.order_number) return;
    const success = await copyToClipboard(order.order_number);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return <Loading text={lang === "bn" ? "অর্ডার স্ট্যাটাস লোড হচ্ছে..." : "Loading order status..."} />;
  }

  if (error || !order || !restaurant) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="text-center p-8 max-w-md w-full">
          <XCircle className="w-16 h-16 text-error mx-auto mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">
            {lang === "bn" ? "অর্ডার খুঁজে পাওয়া যায়নি" : "Order Not Found"}
          </h2>
          <p className="text-sm text-text-secondary mb-6">
            {error || (lang === "bn" ? "আপনার অনুরোধকৃত অর্ডারটি বিদ্যমান নেই।" : "The requested order does not exist.")}
          </p>
          <Link to="/">
            <Button fullWidth>{lang === "bn" ? "হোমে ফিরে যান" : "Go to Homepage"}</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const isCancelled = order.status === "cancelled" || order.status === "rejected";
  const isTakeaway = order.order_type === "takeaway" || order.order_type === "counter";
  const isDineIn = !isTakeaway;
  const showDineInWaitNote = isDineIn && ["pending", "accepted", "preparing", "ready"].includes(order.status);

  const steps = [
    {
      key: "pending",
      title: lang === "bn" ? "অর্ডার গৃহীত" : "Order Placed",
      desc: lang === "bn" ? "রেস্তোরাঁয় অর্ডার পাঠানো হয়েছে" : "Sent to restaurant",
      icon: Clock,
    },
    {
      key: "preparing",
      title: lang === "bn" ? "রান্না হচ্ছে" : "Preparing",
      desc: lang === "bn" ? "রান্নাঘরে খাবার প্রস্তুত হচ্ছে" : "Kitchen is cooking",
      icon: UtensilsCrossed,
    },
    {
      key: "ready",
      title: isTakeaway
        ? (lang === "bn" ? "সংগ্রহের জন্য প্রস্তুত" : "Ready for Pickup")
        : (lang === "bn" ? "পরিবেশনের জন্য প্রস্তুত" : "Ready to Serve"),
      desc: isTakeaway
        ? (lang === "bn" ? "কাউন্টার থেকে সংগ্রহ করুন" : "Pick up at counter")
        : (lang === "bn" ? "টেবিলে পৌঁছাবে অথবা সংগ্রহ করুন" : "Ready for table / pickup"),
      icon: Bell,
    },
    {
      key: "completed",
      title: lang === "bn" ? "সম্পন্ন" : "Completed",
      desc: lang === "bn" ? "ধন্যবাদ, আবার আসবেন!" : "Thank you for dining!",
      icon: CheckCircle,
    },
  ];

  const getStepIndex = (status: string) => {
    switch (status) {
      case "pending":
        return 0;
      case "accepted":
      case "preparing":
        return 1;
      case "ready":
      case "served":
        return 2;
      case "completed":
        return 3;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex(order.status);

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link
            to={`/menu/${restaurant.slug}`}
            className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-accent font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "bn" ? "মেনু দেখুন" : "View Menu"}</span>
          </Link>

          {/* Bilingual Switcher */}
          <div className="flex items-center bg-gray-100 p-0.5 rounded-lg border border-gray-200 text-xs font-bold">
            <button
              onClick={() => setLang("en")}
              className={`px-2.5 py-1 rounded-md transition-all ${
                lang === "en" ? "bg-white text-accent shadow-sm" : "text-slate-600 hover:text-gray-900"
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLang("bn")}
              className={`px-2.5 py-1 rounded-md transition-all ${
                lang === "bn" ? "bg-white text-accent shadow-sm" : "text-slate-600 hover:text-gray-900"
              }`}
            >
              বাং
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Restaurant Header */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 text-center">
          {restaurant.logo_url && (
            <img
              src={restaurant.logo_url}
              alt={restaurant.name}
              className="w-16 h-16 rounded-xl object-cover mx-auto mb-3 border border-gray-100 shadow-sm"
            />
          )}
          <h1 className="text-2xl font-black text-gray-900">
            {lang === "bn" && restaurant.name_bn ? restaurant.name_bn : restaurant.name}
          </h1>
          {restaurant.address && (
            <p className="text-xs text-slate-600 mt-1 flex items-center justify-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-600" />
              <span>{restaurant.address}</span>
            </p>
          )}

          {/* Order Number & Table Badge */}
          <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-lg">
              <span className="text-xs text-slate-600 font-medium">
                {lang === "bn" ? "অর্ডার নং:" : "Order:"}
              </span>
              <span className="font-mono font-bold text-sm text-gray-900">
                {order.order_number}
              </span>
              <button
                onClick={handleCopyOrderNumber}
                className="text-slate-600 hover:text-accent transition-colors"
                title="Copy order number"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {order.table_number && (
              <div className="inline-flex items-center gap-1 px-3 py-1.5 bg-accent/10 text-accent font-bold text-xs rounded-lg border border-accent/20">
                <span>📍 {lang === "bn" ? `টেবিল ${order.table_number}` : `Table ${order.table_number}`}</span>
              </div>
            )}

            {isTakeaway && (
              <div className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary/10 text-primary font-bold text-xs rounded-lg">
                <span>🛍️ {lang === "bn" ? "পার্সেল / টেকঅ্যাওয়ে" : "Takeaway / Parcel"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Live Stepper Status */}
        {isCancelled ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
            <XCircle className="w-12 h-12 text-error mx-auto mb-2" />
            <h3 className="text-lg font-bold text-red-900">
              {lang === "bn" ? "অর্ডার বাতিল হয়েছে" : "Order Cancelled"}
            </h3>
            <p className="text-xs text-red-600 mt-1">
              {lang === "bn"
                ? "রেস্তোরাঁ থেকে এই অর্ডারটি বাতিল করা হয়েছে। সহায়তার জন্য রেস্তোরাঁয় যোগাযোগ করুন।"
                : "This order was cancelled by the restaurant. Please contact staff for assistance."}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-base font-bold text-gray-900">
                {lang === "bn" ? "লাইভ অর্ডার ট্র্যাকিং" : "Live Order Status"}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === "bn" ? "লাইভ আপডেট" : "Live Updates"}</span>
              </div>
            </div>

            {/* Stepper Grid */}
            <div className="relative">
              {/* Progress Line */}
              <div className="absolute top-5 left-6 right-6 h-1 bg-gray-200 -z-0">
                <div
                  className="h-full bg-accent transition-all duration-500"
                  style={{ width: `${(currentStep / (steps.length - 1)) * 100}%` }}
                />
              </div>

              <div className="grid grid-cols-4 gap-2 relative z-10">
                {steps.map((step, idx) => {
                  const isDone = idx < currentStep;
                  const isCurrent = idx === currentStep;

                  return (
                    <div key={step.key} className="flex flex-col items-center text-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                          isDone
                            ? "bg-accent text-white"
                            : isCurrent
                            ? "bg-accent text-white ring-4 ring-accent/20 animate-pulse"
                            : "bg-gray-100 text-slate-600 border-2 border-gray-200"
                        }`}
                      >
                        <step.icon className="w-5 h-5" />
                      </div>
                      <p
                        className={`text-xs font-bold mt-2 leading-tight ${
                          isCurrent ? "text-accent" : isDone ? "text-gray-900" : "text-slate-600"
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="text-[10px] text-slate-600 mt-0.5 hidden sm:block">
                        {step.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Preparation Indicator Banner */}
            {order.status === "preparing" && (
              <div className="mt-8 bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-center text-xs text-amber-800">
                🍳{" "}
                <span className="font-bold">
                  {lang === "bn" ? "শেফ আপনার খাবার রান্না করছেন!" : "Chef is cooking your fresh dishes!"}
                </span>{" "}
                {lang === "bn"
                  ? "কিছুক্ষণের মধ্যেই আপনার টেবিলে পৌঁছে দেওয়া হবে।"
                  : "It will be served hot shortly."}
              </div>
            )}

            {order.status === "ready" && (
              <div className="mt-8 bg-green-50 border border-green-200 rounded-xl p-3.5 text-center text-xs text-green-800">
                🔔{" "}
                <span className="font-bold">
                  {lang === "bn" ? "খাবার সম্পূর্ণ প্রস্তুত!" : "Your order is ready!"}
                </span>{" "}
                {isTakeaway
                  ? lang === "bn"
                    ? "অনুগ্রহ করে কাউন্টার থেকে পার্সেল সংগ্রহ করুন।"
                    : "Please collect your parcel from the counter."
                  : lang === "bn"
                  ? "ওয়েটার খাবার টেবিলে নিয়ে আসছেন।"
                  : "Waiter is bringing it to your table."}
              </div>
            )}

            {order.status === "served" && (
              <div className="mt-8 bg-teal-50 border border-teal-200 rounded-xl p-3.5 text-center text-xs text-teal-800">
                🍽️{" "}
                <span className="font-bold">
                  {lang === "bn" ? "খাবার পরিবেশন করা হয়েছে!" : "Your food has been served!"}
                </span>{" "}
                {lang === "bn"
                  ? "উপভোগ করুন আপনার খাবার! বিল পরিশোধ করতে ওয়েটারকে বলুন বা কাউন্টারে যোগাযোগ করুন।"
                  : "Enjoy your meal! Please settle your bill at the counter or with your waiter."}
              </div>
            )}
          </div>
        )}

        {/* Itemized Receipt */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <FileText className="w-4 h-4 text-accent" />
            <h3 className="font-bold text-gray-900 text-sm">
              {lang === "bn" ? "অর্ডারের বিবরণ" : "Order Summary"}
            </h3>
          </div>

          <div className="divide-y divide-gray-100">
            {order.items?.map((item, idx) => (
              <div key={idx} className="py-3 flex items-start justify-between gap-3 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{item.quantity}x</span>
                    <span className="font-semibold text-gray-800">{item.name}</span>
                  </div>

                  {/* Size variant */}
                  {item.selected_size && (
                    <p className="text-xs text-slate-600 pl-6">
                      {lang === "bn" ? "সাইজ: " : "Size: "}
                      <span className="font-medium text-gray-700">{item.selected_size.name}</span>
                    </p>
                  )}

                  {/* Add-ons */}
                  {item.selected_addons && item.selected_addons.length > 0 && (
                    <p className="text-xs text-slate-600 pl-6">
                      + {item.selected_addons.map((a) => a.name).join(", ")}
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0 font-medium text-gray-900">
                  {formatCurrency(item.item_total)}
                </div>
              </div>
            ))}
          </div>

          {/* Pricing Breakdown */}
          <div className="mt-4 pt-4 border-t border-gray-200 space-y-2 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>{lang === "bn" ? "সাবটোটাল" : "Subtotal"}</span>
              <span className="font-semibold text-gray-900">{formatCurrency(order.subtotal)}</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <div className="flex items-center gap-1">
                <span>{lang === "bn" ? "ভ্যাট (NBR VAT)" : "VAT (5%)"}</span>
                {restaurant.vat_bin_no && (
                  <span className="text-[10px] text-slate-600">BIN: {restaurant.vat_bin_no}</span>
                )}
              </div>
              <span className="font-semibold text-gray-900">{formatCurrency(order.tax)}</span>
            </div>

            <div className="flex justify-between text-base font-black text-gray-900 pt-2 border-t border-gray-100">
              <span>{lang === "bn" ? "সর্বমোট" : "Grand Total"}</span>
              <span className="text-accent">{formatCurrency(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Online Payment / Invoice Status Section */}
        {order.payment_status === "paid" ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-sm space-y-3 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <span className="text-sm font-bold text-emerald-900">
                  {lang === "bn" ? "বিল পরিশোধিত ও সম্পন্ন" : "Bill Paid & Settled"}
                </span>
              </div>
              <span className="px-2.5 py-0.5 bg-emerald-600 text-white text-[11px] font-bold rounded-full uppercase">
                {order.payment_method || "Paid"}
              </span>
            </div>

            <div className="bg-white/80 rounded-xl p-3 text-xs space-y-1.5 border border-emerald-100">
              {order.invoice_number && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-medium">{lang === "bn" ? "ইনভয়েস নং:" : "Invoice Number:"}</span>
                  <span className="font-mono font-bold text-emerald-800">{order.invoice_number}</span>
                </div>
              )}
              {order.payment_transaction_id && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-medium">{lang === "bn" ? "ট্রানজেকশন আইডি:" : "TrxID:"}</span>
                  <span className="font-mono font-bold text-gray-800 bg-gray-100 px-1.5 py-0.2 rounded">
                    {order.payment_transaction_id}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-slate-600 font-medium">{lang === "bn" ? "পরিশোধিত অর্থ:" : "Amount Paid:"}</span>
                <span className="font-black text-emerald-900 tabular-nums">{formatCurrency(order.total)}</span>
              </div>
            </div>

            <button
              onClick={() => window.print()}
              className="w-full py-2.5 px-3 bg-white border border-emerald-300 hover:bg-emerald-100/50 text-emerald-800 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
            >
              <Printer className="w-4 h-4" />
              <span>{lang === "bn" ? "রসিদ প্রিন্ট করুন" : "Print Official Receipt"}</span>
            </button>
          </div>
        ) : !isCancelled ? (
          showDineInWaitNote ? (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-blue-100 bg-gradient-to-br from-blue-50/50 via-white to-blue-50/30 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-1">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-gray-900 text-sm">
                {lang === "bn" ? "পোস্ট-সার্ভিস পেমেন্ট" : "Post-Service Payment"}
              </h3>
              <p className="text-xs text-gray-600 max-w-sm mx-auto leading-relaxed">
                {lang === "bn"
                  ? "আপনার বিলটি খাবার পরিবেশন সম্পন্ন হওয়ার পর পরিশোধের জন্য উন্মুক্ত হবে।"
                  : "Your bill will be ready to pay once your food is served."}
              </p>
              <div className="pt-2 text-[11px] text-slate-600">
                <span>{lang === "bn" ? "পরিশোধযোগ্য মোট: " : "Payable Total: "}</span>
                <span className="font-bold text-gray-700">{formatCurrency(order.total)}</span>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">
                      {lang === "bn" ? "বিল পরিশোধ করুন" : "Settle Your Bill"}
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      {order.status === "served"
                        ? lang === "bn"
                          ? "খাবার পরিবেশন সম্পন্ন হয়েছে। আপনার পছন্দের উপায়ে বিল পরিশোধ করুন।"
                          : "Food has been served. Please select your payment method."
                        : isTakeaway
                        ? lang === "bn"
                          ? "টেকঅ্যাওয়ে অর্ডারের জন্য অগ্রিম বিল পরিশোধ করুন বা কাউন্টারে ক্যাশ দিন।"
                          : "Please pay upfront for your takeaway order or pay cash at the counter."
                        : lang === "bn"
                        ? "পেমেন্ট পদ্ধতি নির্বাচন করুন বা কাউন্টারে ক্যাশ প্রদান করুন।"
                        : "Choose your preferred payment method below."}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-600 uppercase font-bold block">Payable</span>
                  <span className="text-base font-black text-accent">{formatCurrency(order.total)}</span>
                </div>
              </div>

              {/* Option 1: Cash Selected Confirmation */}
              {cashSelected ? (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3 animate-fadeIn">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-xs text-emerald-950">
                          {lang === "bn" ? "ক্যাশ পেমেন্ট নির্বাচিত" : "Cash Payment Selected"}
                        </h4>
                        <span className="text-[10px] bg-emerald-600 text-white font-bold px-2 py-0.2 rounded-full">
                          Confirmed
                        </span>
                      </div>
                      <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                        {lang === "bn"
                          ? "অনুগ্রহ করে কাউন্টারে এসে অথবা আপনার টেবিলের ওয়েটারকে নগদ অর্থ প্রদান করুন। ক্যাশিয়ার আপনাকে সিলযুক্ত সরকারি মূসক রসিদ প্রদান করবেন।"
                          : "Cash selected — Please pay at the counter or to your waiter. The cashier will settle your bill and hand over your verified receipt."}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-emerald-200/60 flex items-center justify-between">
                    <span className="text-[11px] text-emerald-700">
                      {lang === "bn" ? "অনলাইনে পে করতে চান?" : "Prefer to pay online?"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCashSelected(false);
                        setShowPaymentModal(true);
                      }}
                      className="text-xs font-bold text-accent hover:underline flex items-center gap-1"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{lang === "bn" ? "বিকাশ / নগদ দিয়ে পে করুন" : "Switch to bKash / Nagad Pay"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Hybrid Payment Selection Options */
                <div className="grid sm:grid-cols-2 gap-3">
                  {/* Option 1: Pay with Cash */}
                  <div className="border border-gray-200 rounded-xl p-4 flex flex-col justify-between hover:border-emerald-300 hover:bg-emerald-50/30 transition-all group">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Banknote className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-gray-900 group-hover:text-emerald-900 transition-colors">
                          {lang === "bn" ? "ক্যাশ পেমেন্ট" : "Pay with Cash"}
                        </h4>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          {lang === "bn"
                            ? "কাউন্টারে বা ওয়েটারকে সরাসরি নগদ টাকা প্রদান করুন"
                            : "Pay cash at the restaurant counter or to your waiter"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSelectCash}
                      disabled={cashSelecting}
                      className="w-full py-2.5 px-3 bg-white border border-gray-300 hover:border-emerald-500 hover:bg-emerald-50 text-gray-800 hover:text-emerald-900 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-2xs disabled:opacity-50"
                    >
                      {cashSelecting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{lang === "bn" ? "ক্যাশ নির্বাচন করুন" : "Select Cash Payment"}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Option 2: Pay Online (Sandbox Gateway) */}
                  <div className="border border-orange-200 rounded-xl p-4 bg-gradient-to-br from-orange-50/40 via-pink-50/30 to-purple-50/40 flex flex-col justify-between hover:border-orange-400 transition-all">
                    <div className="mb-3">
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-orange-600 animate-pulse" />
                          <h4 className="font-black text-xs text-gray-900">
                            {lang === "bn" ? "অনলাইন পেমেন্ট" : "Pay Online"}
                          </h4>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200">
                          SANDBOX PAY
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] text-gray-600 font-medium mb-1">
                        <span className="px-1.5 py-0.2 rounded bg-pink-100 text-pink-700 font-bold">bKash</span>
                        <span className="px-1.5 py-0.2 rounded bg-orange-100 text-orange-700 font-bold">Nagad</span>
                        <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 font-bold">Card</span>
                      </div>

                      <p className="text-[11px] text-gray-600 mt-1 leading-snug">
                        {lang === "bn"
                          ? "বিকাশ, নগদ অথবা কার্ড দিয়ে তাৎক্ষণিক বিল পরিশোধ ও টেবিল রিলিজ করুন"
                          : "Instant digital settlement with TrxID & digital VAT invoice receipt"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowPaymentModal(true)}
                      className="w-full py-2.5 px-3 bg-gradient-to-r from-orange-600 via-[#E2136E] to-purple-600 hover:from-orange-700 hover:via-[#C2105D] hover:to-purple-700 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>
                        {lang === "bn"
                          ? `অনলাইনে পে করুন (${formatCurrency(order.total)})`
                          : `Pay Online (${formatCurrency(order.total)})`}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        ) : null}

        {/* Online Payment Sandbox Gateway Modal */}
        {showPaymentModal && restaurant && (
          <OnlinePaymentModal
            orderId={order.id}
            orderNumber={order.order_number}
            payableTotal={order.total}
            customerPhone={order.customer_phone}
            restaurantName={restaurant.name}
            onClose={() => setShowPaymentModal(false)}
            onPaymentSuccess={() => {
              fetchStatus();
            }}
          />
        )}

        {/* Customer & Timestamp Info */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-200 text-xs text-slate-600 space-y-1.5">
          <p>
            <span className="font-semibold text-gray-700">{lang === "bn" ? "গ্রাহকের নাম: " : "Customer: "}</span>
            {order.customer_name} ({order.customer_phone})
          </p>
          <p>
            <span className="font-semibold text-gray-700">{lang === "bn" ? "অর্ডারের সময়: " : "Placed At: "}</span>
            {formatDateTime(order.created_at)}
          </p>
          {restaurant.phone && (
            <p className="flex items-center gap-1 pt-1 text-gray-700">
              <Phone className="w-3.5 h-3.5 text-accent" />
              <span>{lang === "bn" ? "রেস্তোরাঁ হেল্পলাইন: " : "Restaurant Phone: "}</span>
              <a href={`tel:${restaurant.phone}`} className="font-bold text-accent hover:underline">
                {restaurant.phone}
              </a>
            </p>
          )}
        </div>

        {/* Action Button: Order More Items */}
        <Link to={`/menu/${restaurant.slug}`}>
          <Button fullWidth variant="outline" className="flex items-center justify-center gap-2">
            <UtensilsCrossed className="w-4 h-4" />
            <span>{lang === "bn" ? "আরও খাবার অর্ডার করুন" : "Order More Items"}</span>
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default OrderStatusPage;
