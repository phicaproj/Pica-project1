"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getPhaseLabel } from "@/lib/phaseLabels";
import {
  Activity,
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Loader,
  Lock,
  MessageSquare,
  Plus,
  Sparkles,
  User,
  X,
  XCircle,
} from "lucide-react";
import {
  bookConsultation,
  getConsultationTiers,
  getMe,
  getMyConsultationResults,
  getMyConsultations,
  getMySubscription,
  verifyPayment,
  type CompletedResultOption,
  type ConsultationBookingPayload,
  type ConsultationTierPublic,
  type MeUser,
  type MySubscriptionPayload,
} from "@/lib/authClient";
import { ConsultationSkeleton } from "@/components/ui/skeleton";
import {
  convertFromUsd,
  formatMoney,
  resolveDisplayCurrency,
  type Currency,
} from "@/lib/utils";
import Script from "next/script";
import { useTheme } from "@/components/ThemeContext";

// Paystack inline-widget shape
type PaystackHandler = { openIframe: () => void };
type PaystackSetupOptions = {
  key: string;
  email: string;
  amount: number;
  ref: string;
  currency?: string;
  callback: (response: { reference: string }) => void;
  onClose: () => void;
};
declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: PaystackSetupOptions) => PaystackHandler;
    };
  }
}

const PAYSTACK_PUBLIC_KEY = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

// ─── Constants & Mock Data ──────────────────────────────────────────────────

const EXPERTS = [
  {
    id: "exp-1",
    name: "Dr. Aris Thorne",
    title: "Operations & Logistics Architecture",
    role: "Chief Systems Architect",
    avatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=120&h=120",
    specialty: "Global Markets Expert",
    rating: 4.9,
    reviews: 124,
    availability: "Today, 2:30 PM",
    tier: 3,
    domain: "Operations",
  },
  {
    id: "exp-2",
    name: "Sarah Jenkins",
    title: "Financial Growth Engineer",
    role: "Financial Growth Specialist",
    avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=120&h=120",
    specialty: "Scalability Specialist",
    rating: 5.0,
    reviews: 89,
    availability: "Tomorrow, 10:00 AM",
    tier: 2,
    domain: "Finance",
  },
  {
    id: "exp-3",
    name: "Marcus Vane",
    title: "Marketing & Brand Physics",
    role: "Omnichannel Strategist",
    avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=120&h=120",
    specialty: "Omnichannel Expert",
    rating: 4.8,
    reviews: 210,
    availability: "Wed, 1:00 PM",
    tier: 1,
    domain: "Marketing",
  },
  {
    id: "exp-4",
    name: "Elena Rossi",
    title: "Human Resource Dynamics",
    role: "Culture Strategist",
    avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=120&h=120",
    specialty: "Talent Architect",
    rating: 4.9,
    reviews: 156,
    availability: "Today, 4:00 PM",
    tier: 1,
    domain: "HR",
  },
  {
    id: "exp-5",
    name: "David Chen",
    title: "Corporate Strategy & AI",
    role: "Process Optimizer",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=120&h=120",
    specialty: "Automation Architect",
    rating: 4.7,
    reviews: 42,
    availability: "Monday, 9:00 AM",
    tier: 2,
    domain: "Strategy",
  },
  {
    id: "exp-6",
    name: "Amara Okafor",
    title: "International Expansion Strategy",
    role: "Market Penetration Specialist",
    avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&q=80&w=120&h=120",
    specialty: "Cross-border Expansion",
    rating: 5.0,
    reviews: 312,
    availability: "Today, 1:15 PM",
    tier: 3,
    domain: "Strategy",
  },
];

const SPOTLIGHTS = [
  {
    name: "Saira Jenkins",
    role: "Security & Compliance",
    avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=80&h=80",
  },
  {
    name: "Julian Vane",
    role: "Capital Deployment",
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=80&h=80",
  },
];

const STATUS_COPY: Record<string, { label: string; tone: string }> = {
  REQUESTED: { label: "Requested", tone: "bg-amber-500/10 text-amber-400 border border-amber-500/20" },
  CONFIRMED: { label: "Confirmed", tone: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" },
  ATTENDED: { label: "Attended", tone: "bg-blue-500/10 text-blue-400 border border-blue-500/20" },
  NO_SHOW: { label: "No show", tone: "bg-rose-500/10 text-rose-400 border border-rose-500/20" },
  CANCELLED: { label: "Cancelled", tone: "bg-gray-500/10 text-gray-400 border border-gray-500/20" },
};

// ─── Formatters ──────────────────────────────────────────────────────────

const formatDateTime = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const bandColor = (band: string) => {
  const b = band.toUpperCase();
  if (b === "GREEN") return "text-emerald-400";
  if (b === "RED") return "text-rose-400";
  return "text-amber-400";
};

const labelForResult = (r: CompletedResultOption) => {
  const phase = getPhaseLabel(r.phase);
  const pillar =
    r.pillarName ?? (r.phase === "PHASE2B" ? r.pillarCode ?? "Pillar" : "All pillars");
  const date = formatDate(r.generatedAt);
  const score = Math.round(r.totalScore);
  return `${pillar} • ${phase} • ${date} • ${score} ${r.colorBand}`;
};

export default function ConsultationPage() {
  const { dark } = useTheme();
  const d = dark;
  const [me, setMe] = useState<MeUser | null>(null);
  const [tiers, setTiers] = useState<ConsultationTierPublic[]>([]);
  const [usdToNgn, setUsdToNgn] = useState(1);
  const [bookings, setBookings] = useState<ConsultationBookingPayload[]>([]);
  const [results, setResults] = useState<CompletedResultOption[]>([]);
  const [mySub, setMySub] = useState<MySubscriptionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Booking Modal State
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingStep, setBookingStep] = useState(1); // 1 = select tier, 2 = schedule/details, 3 = confirmed
  const [selectedTier, setSelectedTier] = useState<ConsultationTierPublic | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>((() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d;
  })());
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>("11:00 AM");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [relatedSessionResultId, setRelatedSessionResultId] = useState("");
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [activeViewingBooking, setActiveViewingBooking] = useState<ConsultationBookingPayload | null>(null);

  const displayCurrency: Currency = useMemo(
    () => resolveDisplayCurrency(me?.country ?? null),
    [me?.country],
  );

  const refresh = async () => {
    const [meRes, tiersRes, bookingsRes, resultsRes, subRes] = await Promise.all([
      getMe(),
      getConsultationTiers(),
      getMyConsultations(),
      getMyConsultationResults(),
      getMySubscription(),
    ]);
    if (meRes.data) setMe(meRes.data.user);
    if (tiersRes.data) {
      setTiers(tiersRes.data.tiers);
      setUsdToNgn(tiersRes.data.usdToNgn);
    }
    if (bookingsRes.data) setBookings(bookingsRes.data.bookings);
    if (resultsRes.data) setResults(resultsRes.data.results);
    if (subRes.data?.subscription) {
      const s = subRes.data.subscription;
      setMySub(s.status === "ACTIVE" || s.status === "PAST_DUE" ? s : null);
    } else {
      setMySub(null);
    }
    if (meRes.error && !me) {
      setError(meRes.error.message ?? "Could not load your account.");
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await refresh();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openBookingModal = () => {
    const defaultTier = tiers.length > 0 ? tiers[0] : null;
    setSelectedTier(defaultTier);
    setBookingStep(1);
    setTopic("");
    setNotes("");
    setRelatedSessionResultId("");
    setCheckoutUrl(null);
    const d = new Date();
    d.setDate(d.getDate() + 1);
    setSelectedDate(d);
    setCurrentYear(d.getFullYear());
    setCurrentMonth(d.getMonth());
    setBookingModalOpen(true);
  };

  // Performance calculations
  const maxScore = useMemo(() => {
    if (results.length === 0) return 96.2;
    return Math.max(...results.map((r) => r.totalScore));
  }, [results]);

  // Calendar helper functions
  const getDaysInMonth = (year: number, month: number) => {
    const date = new Date(year, month, 1);
    const days = [];
    let startDay = date.getDay(); // 0 is Sun, 1 is Mon...
    // Adjust startDay so 0 is Mon, 6 is Sun
    startDay = startDay === 0 ? 6 : startDay - 1;
    
    for (let i = 0; i < startDay; i++) {
      days.push(null);
    }
    
    const totalDays = new Date(year, month + 1, 0).getDate();
    for (let i = 1; i <= totalDays; i++) {
      days.push(new Date(year, month, i));
    }
    
    return days;
  };

  const isPastDate = (d: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d.getTime() < today.getTime();
  };

  const handlePrevMonth = () => {
    setCurrentMonth((m) => {
      if (m === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return m - 1;
    });
  };

  const handleNextMonth = () => {
    setCurrentMonth((m) => {
      if (m === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return m + 1;
    });
  };

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const monthLabel = `${monthNames[currentMonth]} ${currentYear}`;
  const days = useMemo(() => getDaysInMonth(currentYear, currentMonth), [currentYear, currentMonth]);

  const percentile = useMemo(() => {
    if (results.length === 0) return "96.2%";
    return `${Math.min(99.9, Math.round(maxScore * 10) / 10)}%`;
  }, [maxScore]);

  const percentileText = useMemo(() => {
    if (results.length === 0) return "Top 4%";
    const rank = Math.max(1, 100 - maxScore);
    return `Top ${Math.round(rank)}%`;
  }, [maxScore]);

  const coveredTier = useMemo(() => {
    if (!mySub) return null;
    return tiers.find((t) => t.tier === mySub.plan.tier) ?? null;
  }, [mySub, tiers]);

  const activeBookings = useMemo(() => {
    return bookings.filter(
      (b) => b.status === "CONFIRMED" || b.status === "REQUESTED",
    );
  }, [bookings]);

  const pastBookings = useMemo(() => {
    return bookings.filter(
      (b) => b.status !== "CONFIRMED" && b.status !== "REQUESTED",
    );
  }, [bookings]);

  const consultationsRemaining = useMemo(() => {
    if (!mySub) return 0;
    return Math.max(
      0,
      mySub.plan.consultationsPerMonth - mySub.usage.consultationsUsed,
    );
  }, [mySub]);


  const verifyWithRetry = async (reference: string) => {
    let attempts = 0;
    const maxAttempts = 3;
    while (attempts < maxAttempts) {
      attempts++;
      const verify = await verifyPayment(reference);
      if (!verify.error && verify.data?.paid) {
        return { ok: true, message: "Payment verified successfully" };
      }
      const status = verify.data?.status;
      if (verify.error || (status && status !== "PENDING")) {
        return {
          ok: false,
          message:
            verify.error?.message ??
            `Payment verification failed with status: ${status}`,
        };
      }
      if (attempts < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    return { ok: false, message: "Payment verification timed out. We are still processing it." };
  };

  const handlePendingPaymentClick = (booking: ConsultationBookingPayload) => {
    if (!booking.payment) return;
    const { reference, amount, currency, authorizationUrl } = booking.payment;

    if (typeof window !== "undefined" && window.PaystackPop && PAYSTACK_PUBLIC_KEY) {
      const handler = window.PaystackPop.setup({
        key: PAYSTACK_PUBLIC_KEY,
        email: me?.email ?? "",
        amount: Math.round(Number(amount) * 100),
        ref: reference,
        currency,
        callback: (response) => {
          void (async () => {
            setSubmittingBooking(true);
            const result = await verifyWithRetry(response.reference);
            setSubmittingBooking(false);
            if (result.ok) {
              setToast("Payment completed successfully!");
              await refresh();
            } else {
              alert(result.message);
            }
          })();
        },
        onClose: () => {},
      });
      handler.openIframe();
    } else {
      if (authorizationUrl) {
        window.open(authorizationUrl, "_blank");
      } else {
        alert("Payment gateway configuration issue. Please contact support at support@beauvisiongroup.com.");
      }
    }
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTier) return;

    const dbTier = selectedTier;

    if (topic.trim().length < 3) {
      alert("Provide a briefing topic (minimum 3 characters).");
      return;
    }

    setSubmittingBooking(true);
    const formattedDate = selectedDate.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const mockPreferred = `${formattedDate} at ${selectedTimeSlot} (CET)`;

    const res = await bookConsultation({
      tierId: dbTier.id,
      topic: topic.trim(),
      notes: notes.trim() || undefined,
      preferredTimes: mockPreferred,
      relatedSessionResultId: relatedSessionResultId || undefined,
    });
    setSubmittingBooking(false);

    if (res.error || !res.data) {
      alert(res.error?.message ?? "Failed to book session.");
      return;
    }

    await refresh();

    if (res.data.coveredBySubscription) {
      setBookingStep(3);
    } else {
      const paymentObj = res.data.booking.payment;
      if (!paymentObj) {
        setBookingStep(3);
        return;
      }

      const { reference, amount, currency, authorizationUrl } = paymentObj;

      if (typeof window !== "undefined" && window.PaystackPop && PAYSTACK_PUBLIC_KEY) {
        const handler = window.PaystackPop.setup({
          key: PAYSTACK_PUBLIC_KEY,
          email: me?.email ?? "",
          amount: Math.round(Number(amount) * 100),
          ref: reference,
          currency,
          callback: (response) => {
            void (async () => {
              setSubmittingBooking(true);
              const result = await verifyWithRetry(response.reference);
              setSubmittingBooking(false);
              if (result.ok) {
                setCheckoutUrl(null);
                setBookingStep(3);
                await refresh();
              } else {
                alert(result.message);
              }
            })();
          },
          onClose: () => {},
        });
        handler.openIframe();
      } else {
        if (authorizationUrl) {
          setCheckoutUrl(authorizationUrl);
          setBookingStep(3);
        } else {
          setBookingStep(3);
        }
      }
    }
  };

  if (loading) {
    return <ConsultationSkeleton />;
  }

  if (error || !me) {
    return (
      <div className={`flex min-h-[60vh] items-center justify-center px-6 ${d ? 'bg-[#090b0f]' : 'bg-gray-50'}`}>
        <div className="max-w-md text-center">
          <p className="mb-4 text-red-500">{error ?? "Account unavailable"}</p>
          <Link
            href="/Auth/login"
            className="inline-block rounded-xl bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${d ? 'text-gray-200' : 'text-gray-800'}`}>
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-start gap-3 rounded-2xl border p-4 text-sm shadow-2xl ${
          d 
            ? 'border-emerald-500/30 bg-[#0d1512] text-emerald-300' 
            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
        }`}>
          <CheckCircle2 className={`mt-0.5 h-4 w-4 flex-shrink-0 ${d ? 'text-emerald-400' : 'text-emerald-600'}`} />
          <span className="flex-1 font-medium">{toast}</span>
          <button
            onClick={() => setToast(null)}
            className={`${d ? 'text-emerald-300 hover:text-emerald-100' : 'text-emerald-700 hover:text-emerald-900'} transition`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {bookings.length > 0 ? (
        // ─── ACTIVE BOOKINGS DASHBOARD LAYOUT ───
        <div className="space-y-8 animate-fadeIn">
          {/* Header Banner */}
          <div data-tour="consultation-overview" className={`relative overflow-hidden rounded-3xl border p-8 md:p-10 ${
            d
              ? 'border-white/5 bg-gradient-to-br from-[#0c1a26] via-[#0b141e] to-[#090d16]'
              : 'border-gray-200 bg-gradient-to-br from-orange-50/50 via-white to-gray-50'
          }`}>
            <div className="absolute right-0 top-0 h-40 w-40 bg-orange-500/10 rounded-full blur-3xl" />
            <div className="absolute left-1/3 bottom-0 h-32 w-32 bg-emerald-500/5 rounded-full blur-3xl" />

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
              <div>
                <h1 className={`text-3xl md:text-4xl font-extrabold tracking-tight ${d ? 'text-white' : 'text-gray-900'}`}>
                  Your Strategic Advisory
                </h1>
                <p className={`mt-2 text-sm md:text-base max-w-2xl leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                  Optimize your operational trajectory with high-performance architect
                  insights. Currently tracking at the {percentile} efficiency tier.
                </p>
              </div>

              {/* Performance Index Box */}
              <div className={`flex items-center gap-4 rounded-2xl border p-4 md:p-5 backdrop-blur ${
                d ? 'border-white/5 bg-[#121620]/60' : 'border-gray-200 bg-white/80 shadow-sm'
              }`}>
                <div>
                  <p className={`text-[10px] font-bold tracking-widest uppercase ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                    Performance Index
                  </p>
                  <p className={`text-2xl font-black mt-1 ${d ? 'text-emerald-400' : 'text-emerald-600'}`}>
                    {percentile}
                  </p>
                </div>
                <div className={`h-10 w-[1px] ${d ? 'bg-white/10' : 'bg-gray-200'}`} />
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                  d ? 'bg-emerald-500/10 text-emerald-300' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}>
                  {percentileText}
                </span>
              </div>
            </div>
          </div>

          {/* Two-Column Workspace */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* Left Column (Main Engagement Content) */}
            <div className="space-y-8 lg:col-span-2">
              {/* Current Engagements */}
              <div data-tour="consultation-engagements">
                <h3 className={`text-xs font-bold uppercase tracking-widest mb-4 ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Current Engagement
                </h3>
                {activeBookings.length > 0 ? (
                  <div className="space-y-4">
                    {activeBookings.map((b) => {
                      const isConfirmed = b.status === "CONFIRMED";
                      const displayTitle = b.topic;

                      return (
                        <div
                          key={b.id}
                          onClick={() => setActiveViewingBooking(b)}
                          className={`relative overflow-hidden rounded-2xl border p-6 transition duration-300 cursor-pointer ${
                            d
                              ? 'border-white/5 bg-[#111318] hover:border-white/10 hover:bg-white/[0.02]'
                              : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-md'
                          }`}
                        >
                          <div className={`absolute right-0 top-0 h-24 w-24 rounded-bl-full ${d ? 'bg-white/[0.01]' : 'bg-gray-50'}`} />
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                              {b.payment && b.payment.status === "PENDING" ? (
                                <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${
                                  d ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-rose-50 text-rose-600 border border-rose-200'
                                }`}>
                                  Payment Pending
                                </span>
                              ) : (
                                <span
                                  className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${
                                    d ? (STATUS_COPY[b.status]?.tone || "") : (
                                      b.status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                                      b.status === "REQUESTED" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                                      b.status === "ATTENDED" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                                      b.status === "NO_SHOW" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                                      "bg-gray-100 text-gray-700 border border-gray-200"
                                    )
                                  }`}
                                >
                                  {STATUS_COPY[b.status]?.label || b.status}
                                </span>
                              )}
                              {b.coveredBySubscription && (
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  d ? 'bg-orange-500/10 border border-orange-500/20 text-orange-400' : 'bg-orange-50 border border-orange-200 text-orange-600'
                                }`}>
                                  <Crown className="h-3 w-3" />
                                  Subscription Credit
                                </span>
                              )}
                            </div>
                            {isConfirmed && b.meetingLink ? (
                              <a
                                href={b.meetingLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-2.5 text-xs font-bold text-white transition-all shadow-lg shadow-orange-500/20 active:scale-95"
                              >
                                <MessageSquare className="h-4 w-4" />
                                Enter Briefing Room
                              </a>
                            ) : b.payment && b.payment.status === "PENDING" ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePendingPaymentClick(b);
                                }}
                                className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-2.5 text-xs font-bold text-white transition-all shadow-lg shadow-orange-500/20 active:scale-95"
                              >
                                <CreditCard className="h-4 w-4" />
                                Complete Payment
                              </button>
                            ) : (
                              <span className={`text-xs font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
                                d ? 'text-amber-400 bg-amber-500/5 border-amber-500/15' : 'text-amber-700 bg-amber-50 border-amber-200'
                              }`}>
                                <Clock className="h-3.5 w-3.5" />
                                Awaiting Scheduler Confirmation
                              </span>
                            )}
                          </div>

                          <h2 className={`text-xl font-bold mt-4 leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
                            {displayTitle}
                          </h2>

                          {/* Related Results linked indicator */}
                          {b.relatedResult && (
                            <div className={`mt-3 flex items-center gap-2 text-xs p-2.5 rounded-lg border w-fit ${
                              d ? 'text-gray-400 bg-white/[0.02] border-white/5' : 'text-gray-600 bg-gray-50 border-gray-200'
                            }`}>
                              <Sparkles className="h-3.5 w-3.5 text-orange-500" />
                              <span>
                                Linked Scan:{" "}
                                <span className={`font-semibold ${bandColor(b.relatedResult.colorBand)}`}>
                                  {b.relatedResult.pillarCode || "Diagnostic"} ({Math.round(b.relatedResult.totalScore)} Score)
                                </span>
                              </span>
                            </div>
                          )}

                          <div className={`mt-6 pt-5 border-t flex flex-wrap items-center justify-between gap-4 ${d ? 'border-white/5' : 'border-gray-100'}`}>
                            {/* Package Info */}
                            <div className="flex items-center gap-3">
                              <div className={`h-10 w-10 rounded-xl flex items-center justify-center border ${
                                d ? 'bg-orange-500/10 border-orange-500/20' : 'bg-orange-50 border-orange-200'
                              }`}>
                                <Sparkles className="h-5 w-5 text-orange-500" />
                              </div>
                              <div>
                                <p className={`text-sm font-bold ${d ? 'text-white' : 'text-gray-900'}`}>
                                  {b.tier.name}
                                </p>
                                <p className={`text-[10px] ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                                  Advisory Package
                                </p>
                              </div>
                            </div>

                            {/* Schedule details */}
                            <div className={`flex items-center gap-6 text-xs ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                              <div className="flex items-center gap-2">
                                <Calendar className="h-4 w-4 text-orange-500" />
                                <div>
                                  <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                                    Session Date
                                  </p>
                                  <p className={`font-semibold mt-0.5 ${d ? 'text-white' : 'text-gray-900'}`}>
                                    {b.scheduledAt ? formatDate(b.scheduledAt) : "Proposing Slots"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-orange-500" />
                                <div>
                                  <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                                    Time/Duration
                                  </p>
                                  <p className={`font-semibold mt-0.5 ${d ? 'text-white' : 'text-gray-900'}`}>
                                    {b.scheduledAt
                                      ? formatDateTime(b.scheduledAt).split(",")[1]?.trim() || "11:00 AM"
                                      : `${b.tier.durationMinutes} min Call`}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={`rounded-2xl border border-dashed p-8 text-center ${
                    d ? 'border-white/5 bg-[#111318]/40' : 'border-gray-200 bg-gray-50/50'
                  }`}>
                    <Calendar className={`h-8 w-8 mx-auto mb-2 ${d ? 'text-gray-600' : 'text-gray-400'}`} />
                    <p className={`text-sm ${d ? 'text-gray-500' : 'text-gray-500'}`}>No active bookings scheduled.</p>
                  </div>
                )}
              </div>

              {/* Historical Archive */}
              <div>
                <h3 className={`text-xs font-bold uppercase tracking-widest mb-4 ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Historical Archive
                </h3>
                {pastBookings.length > 0 ? (
                  <div className="space-y-3">
                    {pastBookings.map((b) => (
                      <HistoryRow
                        key={b.id}
                        booking={b}
                        onOpenDetails={() => setActiveViewingBooking(b)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className={`rounded-2xl border border-dashed p-8 text-center ${
                    d ? 'border-white/5 bg-[#111318]/40' : 'border-gray-200 bg-gray-50/50'
                  }`}>
                    <FileText className={`h-8 w-8 mx-auto mb-2 ${d ? 'text-gray-600' : 'text-gray-400'}`} />
                    <p className={`text-sm ${d ? 'text-gray-500' : 'text-gray-500'}`}>No completed advisory history.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column (Sidebar Quick Actions) */}
            <div className="space-y-8">
              {/* Quick Booking */}
              <div data-tour="consultation-booking" className={`rounded-2xl border p-6 ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-white shadow-sm'}`}>
                <h4 className={`text-lg font-bold mb-2 ${d ? 'text-white' : 'text-gray-900'}`}>Quick Booking</h4>
                <p className={`text-xs mb-6 leading-relaxed ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                  Fast track an operational briefing with Pica&apos;s lead celestial architects.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className={`text-[10px] font-bold uppercase tracking-widest mb-1.5 block ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                      Select Domain
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={openBookingModal}
                        className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition text-center ${
                          d 
                            ? 'border-orange-500/20 hover:border-orange-500 bg-orange-500/5 hover:bg-orange-500/10 text-white' 
                            : 'border-orange-200 hover:border-orange-500 bg-orange-50/50 hover:bg-orange-100 text-gray-900'
                        }`}
                      >
                        Cloud Arch
                      </button>
                      <button
                        onClick={openBookingModal}
                        className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition text-center ${
                          d 
                            ? 'border-white/5 hover:border-white/20 bg-white/[0.02] text-white' 
                            : 'border-gray-200 hover:border-gray-300 bg-gray-50 text-gray-900'
                        }`}
                      >
                        Security
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase tracking-widest mb-1.5 block ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                      Urgency Level
                    </label>
                    <div className="relative pt-1">
                      <div className={`h-1.5 w-full rounded-full overflow-hidden ${d ? 'bg-white/5' : 'bg-gray-100'}`}>
                        <div className="h-full bg-gradient-to-r from-orange-500 to-amber-500 w-1/3 rounded-full" />
                      </div>
                      <div className={`flex justify-between items-center text-[10px] mt-2 font-medium ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                        <span>Standard</span>
                        <span>Rush</span>
                        <span>Critical</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={openBookingModal}
                    className="w-full mt-6 py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white uppercase tracking-wider transition shadow-lg shadow-orange-500/15"
                  >
                    Request Priority Scan
                  </button>
                </div>
              </div>

              {/* Consultant Spotlights */}
              <div className={`rounded-2xl border p-6 ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-white shadow-sm'}`}>
                <h4 className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Consultant Spotlights
                </h4>
                <div className="space-y-4">
                  {SPOTLIGHTS.map((s, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-3 rounded-xl border ${
                        d ? 'bg-[#0c0d12] border-white/[0.02]' : 'bg-gray-50 border-gray-100'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={s.avatar}
                          alt={s.name}
                          className={`h-9 w-9 rounded-full object-cover border ${d ? 'border-white/10' : 'border-gray-200'}`}
                        />
                        <div>
                          <p className={`text-xs font-bold ${d ? 'text-white' : 'text-gray-900'}`}>{s.name}</p>
                          <p className={`text-[9px] ${d ? 'text-gray-500' : 'text-gray-400'}`}>{s.role}</p>
                        </div>
                      </div>
                      <ChevronRight className={`h-4 w-4 ${d ? 'text-gray-600' : 'text-gray-400'}`} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Data Synchronization Widget */}
              <div className={`rounded-2xl border p-6 ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-white shadow-sm'}`}>
                <div className="flex items-center justify-between mb-4">
                  <h4 className={`text-xs font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Data Synchronization</h4>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                {/* Visual Representation of Sync Bars */}
                <div className="flex items-end gap-1.5 h-16 mb-4">
                  <div className={`h-1/3 flex-1 rounded-sm ${d ? 'bg-white/5' : 'bg-gray-100'}`} />
                  <div className={`h-1/2 flex-1 rounded-sm ${d ? 'bg-white/5' : 'bg-gray-100'}`} />
                  <div className={`h-3/4 flex-1 rounded-sm ${d ? 'bg-white/5' : 'bg-gray-100'}`} />
                  <div className="bg-emerald-400 h-full flex-1 rounded-sm" />
                  <div className={`h-2/3 flex-1 rounded-sm ${d ? 'bg-white/5' : 'bg-gray-100'}`} />
                </div>
                <p className={`text-[10px] leading-relaxed ${d ? 'text-gray-600' : 'text-gray-500'}`}>
                  Real-time sync active. Consultation metrics are currently 12% above quarterly baseline.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        // ─── EMPTY STATE DESIGN LAYOUT ───
        <div className="space-y-12 animate-fadeIn max-w-5xl mx-auto">
          {/* Hero Banner Grid */}
          <div data-tour="consultation-overview" className={`relative overflow-hidden rounded-3xl border p-8 md:p-12 ${
            d
              ? 'border-white/5 bg-gradient-to-br from-[#0c1a26] via-[#0b141e] to-[#090d16]'
              : 'border-gray-200 bg-gradient-to-br from-orange-50/60 via-white to-gray-50'
          }`}>
            <div className="absolute right-0 top-0 h-64 w-64 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute left-1/4 bottom-0 h-40 w-40 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <div className={`mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  d ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                }`}>
                  <Sparkles className="h-3.5 w-3.5" />
                  Performance Index: Top 4%
                </div>
                <h1 className={`text-4xl md:text-5xl font-black tracking-tight leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
                  Unlock <span className="text-orange-500">Strategic</span> Guidance
                </h1>
                <p className={`mt-4 text-sm md:text-base leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                  Connect with world-class consultants to accelerate your performance
                  improvements based on your {percentile} rank and +24.8%
                  competitive delta findings.
                </p>

                <div data-tour="consultation-booking" className="mt-8 flex flex-wrap gap-4">
                  <button
                    onClick={openBookingModal}
                    className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-6 py-3.5 text-sm font-bold text-white uppercase tracking-wider transition shadow-lg shadow-orange-500/20 active:scale-95"
                  >
                    <Calendar className="h-4 w-4" />
                    Schedule First Consultation
                  </button>
                  <button
                    onClick={openBookingModal}
                    className={`rounded-xl border px-6 py-3.5 text-sm font-semibold transition ${
                      d 
                        ? 'border-white/5 hover:border-white/20 bg-white/[0.02] hover:bg-white/[0.05] text-white' 
                        : 'border-gray-200 hover:border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-900'
                    }`}
                  >
                    View Methodology
                  </button>
                </div>
              </div>

              {/* Decorative performance index circle gauge widget */}
              <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border backdrop-blur min-w-[200px] ${
                d ? 'border-white/5 bg-[#121620]/60' : 'border-gray-200 bg-white/90 shadow-sm'
              }`}>
                <div className="relative flex items-center justify-center h-28 w-28">
                  <svg className="absolute h-full w-full" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke={d ? "#1a202c" : "#e5e7eb"}
                      strokeWidth="6"
                      fill="transparent"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke="#34d399"
                      strokeWidth="6"
                      fill="transparent"
                      strokeDasharray="251.2"
                      strokeDashoffset="9.5" // 96.2%
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className={`text-2xl font-black ${d ? 'text-white' : 'text-gray-900'}`}>96.2%</span>
                </div>
                <p className={`text-[10px] font-bold uppercase tracking-widest mt-4 text-center ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Percentile Delta
                </p>
              </div>
            </div>
          </div>

          {/* Three Feature Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className={`rounded-2xl border p-6 transition group ${
              d ? 'border-white/5 bg-[#111318] hover:border-white/10' : 'border-gray-200 bg-white hover:border-gray-300 shadow-sm'
            }`}>
              <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl group-hover:scale-105 transition ${
                d ? 'bg-orange-500/10 text-orange-400' : 'bg-orange-50 text-orange-600'
              }`}>
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className={`text-base font-bold ${d ? 'text-white' : 'text-gray-900'}`}>AI-Assisted Pre-briefing</h3>
              <p className={`mt-2.5 text-xs leading-relaxed ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                Our neural engine analyzes your data delta before you meet, providing
                consultants with an instant 360° context map of your operational architecture.
              </p>
            </div>

            <div className={`rounded-2xl border p-6 transition group ${
              d ? 'border-white/5 bg-[#111318] hover:border-white/10' : 'border-gray-200 bg-white hover:border-gray-300 shadow-sm'
            }`}>
              <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl group-hover:scale-105 transition ${
                d ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600'
              }`}>
                <Activity className="h-5 w-5" />
              </div>
              <h3 className={`text-base font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Expert Strategy Mapping</h3>
              <p className={`mt-2.5 text-xs leading-relaxed ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                Translate high-level percentile rankings into concrete structural shifts through
                visual roadmap sessions with lead celestial architects.
              </p>
            </div>

            <div className={`rounded-2xl border p-6 transition group ${
              d ? 'border-white/5 bg-[#111318] hover:border-white/10' : 'border-gray-200 bg-white hover:border-gray-300 shadow-sm'
            }`}>
              <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl group-hover:scale-105 transition ${
                d ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'
              }`}>
                <FileText className="h-5 w-5" />
              </div>
              <h3 className={`text-base font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Actionable Execution Plans</h3>
              <p className={`mt-2.5 text-xs leading-relaxed ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                Walk away from every session with a prioritized sprint backlog designed to close
                your competitive delta by an additional 12% in Q3.
              </p>
            </div>
          </div>

          {/* Upcoming Sessions Box (Empty State Version) */}
          <div data-tour="consultation-engagements" className={`rounded-2xl border overflow-hidden ${
            d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-white shadow-sm'
          }`}>
            <div className={`px-6 py-4 border-b flex items-center justify-between ${d ? 'border-white/5' : 'border-gray-100'}`}>
              <h3 className={`text-xs font-bold uppercase tracking-widest ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                Upcoming Sessions
              </h3>
              <span className={`text-[10px] uppercase font-semibold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                No Active Bookings
              </span>
            </div>
            <div className="p-12 text-center flex flex-col items-center justify-center">
              <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${d ? 'bg-white/5' : 'bg-gray-100'}`}>
                <Calendar className={`h-5 w-5 ${d ? 'text-gray-600' : 'text-gray-400'}`} />
              </div>
              <h4 className={`text-lg font-bold ${d ? 'text-white' : 'text-gray-900'}`}>No consultations scheduled</h4>
              <p className={`mt-2 text-xs max-w-md leading-relaxed mx-auto ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                Your performance data suggests high-impact gains are available in the current
                cycle. Start your first session to capture this alpha.
              </p>
            </div>
            <div className={`px-6 py-4 border-t flex items-center justify-between text-xs ${
              d ? 'bg-[#0a0d13] border-white/5 text-gray-500' : 'bg-gray-50 border-gray-100 text-gray-500'
            }`}>
              <div className="flex items-center gap-2">
                <img
                  src={EXPERTS[0].avatar}
                  alt="Dr. Thorne"
                  className={`h-6 w-6 rounded-full object-cover border ${d ? 'border-white/10' : 'border-gray-200'}`}
                />
                <span className={`font-semibold ${d ? 'text-gray-400' : 'text-gray-700'}`}>Lead Architect Available</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Next Slot: Today, 14:00 UTC</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button (FAB) */}
      <button
        onClick={openBookingModal}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center shadow-2xl shadow-orange-500/30 transition hover:scale-105 active:scale-95 z-40"
        aria-label="Book Consultation"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* ─── MULTI-STEP BOOKING MODAL (SCHEDULER WIZARD) ─── */}
      {bookingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className={`relative w-full max-w-4xl rounded-2xl border shadow-2xl flex flex-col max-h-[90vh] ${
            d ? 'border-white/10 bg-[#0c0e14]' : 'border-gray-200 bg-white'
          }`}>
            {/* Modal Header */}
            <div className={`flex items-center justify-between px-6 py-4 border-b ${d ? 'border-white/5' : 'border-gray-100'}`}>
              <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-widest ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                <span>Step {bookingStep} of 3</span>
                <span>•</span>
                <span>
                  {bookingStep === 1
                    ? "Package Selection"
                    : bookingStep === 2
                      ? "Scheduling & Protocol"
                      : "Booking Confirmed"}
                </span>
              </div>
              <button
                onClick={() => setBookingModalOpen(false)}
                className={`rounded-lg p-1 transition ${
                  d ? 'text-gray-500 hover:text-white hover:bg-white/5' : 'text-gray-400 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body Container */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8">
              {/* STEP 1: SELECT TIER */}
              {bookingStep === 1 && (
                <div className="space-y-6 animate-fadeIn">
                  <div>
                    <h2 className={`text-2xl md:text-3xl font-extrabold ${d ? 'text-white' : 'text-gray-900'}`}>
                      Architect your next breakthrough.
                    </h2>
                    <p className={`mt-2 text-xs md:text-sm max-w-3xl leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                      Select an advisory package tier to schedule your operational strategy session.
                      Our consultations are tailored to map your path to long-term scaling capacity.
                    </p>
                  </div>

                  {/* Consultation Tiers Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
                    {[...tiers].sort((a, b) => a.displayOrder - b.displayOrder).map((tierItem) => {
                      const isSelected = selectedTier?.id === tierItem.id;
                      const isCovered = mySub && mySub.plan.tier >= tierItem.tier;
                      const hasQuotaLeft = isCovered && consultationsRemaining > 0;
                      const priceConverted = convertFromUsd(
                        tierItem.priceUsd,
                        displayCurrency,
                        usdToNgn,
                      );

                      const tierIcons: Record<number, React.ReactNode> = {
                        1: <Sparkles className="h-6 w-6 text-blue-500" />,
                        2: <Sparkles className="h-6 w-6 text-orange-500" />,
                        3: <Crown className="h-6 w-6 text-purple-500" />,
                      };
                      const icon = tierIcons[tierItem.tier] || <Sparkles className="h-6 w-6 text-emerald-500" />;

                      return (
                        <div
                          key={tierItem.id}
                          onClick={() => setSelectedTier(tierItem)}
                          className={`relative flex flex-col justify-between rounded-xl border p-6 cursor-pointer transition duration-200 hover:scale-[1.01] ${
                            isSelected
                              ? (d ? "border-orange-500 bg-orange-500/[0.03] ring-1 ring-orange-500/20" : "border-orange-500 bg-orange-50/40 ring-1 ring-orange-500/30")
                              : (d 
                                  ? "border-white/5 bg-[#111318] hover:border-white/10" 
                                  : tierItem.tier === 1
                                    ? "border-gray-200 bg-white hover:border-gray-300 shadow-sm"
                                    : tierItem.tier === 2
                                      ? "border-teal-300 bg-teal-50 hover:border-teal-400 shadow-sm"
                                      : "border-emerald-200 bg-emerald-50 hover:border-emerald-300 shadow-sm")
                          }`}
                        >
                          {/* Checked Indicator */}
                          {isSelected && (
                            <span className="absolute top-4 right-4 h-5 w-5 rounded-full bg-orange-500 text-white flex items-center justify-center text-[10px]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}

                          <div>
                            {/* Icon & Duration */}
                            <div className="flex items-center justify-between mb-4">
                              <div className={`p-3 rounded-lg border ${
                                d ? 'bg-white/[0.02] border-white/5' : 'bg-gray-50 border-gray-100'
                              }`}>
                                {icon}
                              </div>
                              <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-md ${
                                d ? 'text-gray-500 bg-white/[0.03]' : 'text-gray-600 bg-gray-100'
                              }`}>
                                {tierItem.durationMinutes} Min Session
                              </span>
                            </div>

                            {/* Name & Description */}
                            <h4 className={`text-base font-bold mt-2 ${d ? 'text-white' : 'text-gray-900'}`}>
                              {tierItem.name}
                            </h4>
                            <p className={`mt-2 text-xs leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                              {tierItem.description}
                            </p>

                            {tierItem.freeP2ARuns > 0 && (
                              <div className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[9px] font-bold ${
                                d ? 'bg-blue-500/10 border border-blue-500/20 text-blue-400' : 'bg-blue-50 border border-blue-200 text-blue-700'
                              }`}>
                                <Sparkles className="h-3 w-3" />
                                Includes {tierItem.freeP2ARuns} Free Strategic Scan credit{tierItem.freeP2ARuns > 1 ? 's' : ''}
                              </div>
                            )}
                          </div>

                          {/* Price Tag Info */}
                          <div className={`mt-6 pt-4 border-t flex items-center justify-between ${d ? 'border-white/5' : 'border-gray-100'}`}>
                            <span className={`text-[10px] uppercase font-bold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                              Level {tierItem.tier} Package
                            </span>
                            {hasQuotaLeft ? (
                              <span className={`text-xs font-bold flex items-center gap-1 px-2.5 py-1 rounded-full ${
                                d ? 'text-emerald-400 bg-emerald-500/10' : 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                              }`}>
                                <Crown className="h-3 w-3" />
                                Included with Sub
                              </span>
                            ) : (
                              <span className={`text-sm font-extrabold ${d ? 'text-white' : 'text-gray-900'}`}>
                                {formatMoney(priceConverted ?? 0, displayCurrency)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end pt-6">
                    <button
                      onClick={() => setBookingStep(2)}
                      disabled={!selectedTier}
                      className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-6 py-3 text-xs font-bold text-white uppercase tracking-wider transition disabled:opacity-50"
                    >
                      Proceed to Schedule
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: SCHEDULING & PROTOCOL */}
              {bookingStep === 2 && selectedTier && (
                <form onSubmit={handleBookSubmit} className="space-y-8 animate-fadeIn">
                  <div>
                    <h2 className={`text-2xl md:text-3xl font-extrabold mt-1 ${d ? 'text-white' : 'text-gray-900'}`}>
                      Architectural <span className="text-orange-500">Consultation</span>
                    </h2>
                    <p className={`mt-2 text-xs md:text-sm max-w-3xl leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                      Map your operational trajectory with our leads. Dates highlighted in emerald
                      represent peak availability for your sector.
                    </p>
                  </div>

                  {/* Booking fee details box moved to the top */}
                  <div className={`p-4 rounded-xl border flex items-center justify-between ${
                    d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'
                  }`}>
                    <span className={`text-xs ${d ? 'text-gray-400' : 'text-gray-600'}`}>Consultation Service Charge</span>
                    {mySub && mySub.plan.tier >= selectedTier.tier && consultationsRemaining > 0 ? (
                      <span className={`text-xs font-bold flex items-center gap-1 px-2.5 py-1 rounded-full border ${
                        d ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/10' : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      }`}>
                        <Crown className="h-3.5 w-3.5" />
                        Included with subscription ({consultationsRemaining} left)
                      </span>
                    ) : (
                      <span className={`text-sm font-extrabold ${d ? 'text-white' : 'text-gray-900'}`}>
                        {formatMoney(
                          convertFromUsd(
                            selectedTier.priceUsd,
                            displayCurrency,
                            usdToNgn,
                          ) ?? 0,
                          displayCurrency,
                        )}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                    {/* Left Column: Dynamic Calendar Slots */}
                    <div className="lg:col-span-3 space-y-6">
                      <div className={`p-5 rounded-xl border ${
                        d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-white shadow-sm'
                      }`}>
                        <div className="flex items-center justify-between mb-4">
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); handlePrevMonth(); }}
                            className={`p-1 rounded transition ${d ? 'hover:bg-white/5 text-gray-400 hover:text-white' : 'hover:bg-gray-100 text-gray-600 hover:text-gray-900'}`}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <span className={`text-sm font-bold ${d ? 'text-white' : 'text-gray-900'}`}>
                            {monthLabel}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); handleNextMonth(); }}
                            className={`p-1 rounded transition ${d ? 'hover:bg-white/5 text-gray-400 hover:text-white' : 'hover:bg-gray-100 text-gray-600 hover:text-gray-900'}`}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                        {/* Grid representing days of the week */}
                        <div className={`grid grid-cols-7 gap-2 text-center text-[10px] font-bold mb-2 uppercase ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                          <span>Mon</span>
                          <span>Tue</span>
                          <span>Wed</span>
                          <span>Thu</span>
                          <span>Fri</span>
                          <span>Sat</span>
                          <span>Sun</span>
                        </div>
                        {/* Dynamic Calendar Grid */}
                        <div className="grid grid-cols-7 gap-2">
                          {days.map((day, idx) => {
                            if (!day) {
                              return <div key={`empty-${idx}`} className="h-9" />;
                            }
                            const isPast = isPastDate(day);
                            const isSelected = selectedDate.getDate() === day.getDate() &&
                                               selectedDate.getMonth() === day.getMonth() &&
                                               selectedDate.getFullYear() === day.getFullYear();

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={isPast}
                                onClick={() => setSelectedDate(day)}
                                className={`h-9 rounded-lg flex items-center justify-center text-xs font-bold transition relative ${
                                  isSelected
                                    ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20"
                                    : !isPast
                                      ? (d 
                                          ? "border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 hover:border-emerald-500/60" 
                                          : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100")
                                      : (d ? "text-gray-700 cursor-not-allowed line-through" : "text-gray-300 cursor-not-allowed line-through")
                                }`}
                              >
                                {day.getDate()}
                                {!isPast && !isSelected && (
                                  <span className={`absolute bottom-1 h-1 w-1 rounded-full ${d ? 'bg-emerald-400' : 'bg-emerald-600'}`} />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Selected Tier Card */}
                      <div className={`flex items-center gap-4 p-4 rounded-xl border ${
                        d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'
                      }`}>
                        <div className={`h-12 w-12 rounded-xl flex items-center justify-center border ${
                          d ? 'bg-orange-500/10 border-orange-500/20' : 'bg-orange-100 border-orange-200'
                        }`}>
                          <Sparkles className="h-6 w-6 text-orange-500" />
                        </div>
                        <div>
                          <p className={`text-xs font-bold uppercase tracking-wider ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                            Selected Advisory Package
                          </p>
                          <h4 className={`text-sm font-bold mt-0.5 ${d ? 'text-white' : 'text-gray-900'}`}>
                            {selectedTier.name}
                          </h4>
                          <p className="text-[10px] text-orange-500 mt-0.5 font-medium">
                            Level {selectedTier.tier} · {selectedTier.durationMinutes} Minute Strategic Session
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Time slots & Briefing Inputs */}
                    <div className="lg:col-span-2 space-y-6">
                      {/* Slots Selector */}
                      <div>
                        <label className={`text-[10px] font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                          Select Time (CET)
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {["09:30 AM", "11:00 AM", "02:30 PM", "04:00 PM"].map((slot) => {
                            const isSelected = selectedTimeSlot === slot;
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setSelectedTimeSlot(slot)}
                                className={`py-3 text-xs font-semibold rounded-lg text-center border transition ${
                                  isSelected
                                    ? (d ? "border-emerald-400 bg-emerald-500/5 text-emerald-400" : "border-emerald-500 bg-emerald-50 text-emerald-700")
                                    : (d ? "border-white/5 bg-[#111318] hover:border-white/15 text-gray-400 hover:text-white" : "border-gray-200 bg-white hover:border-gray-300 text-gray-600 hover:text-gray-900 shadow-sm")
                                }`}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Briefing inputs */}
                      <div className="space-y-4 pt-2">
                        <div>
                          <label className={`text-[10px] font-bold uppercase tracking-widest block mb-1.5 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                            Critical Focus Area *
                          </label>
                          <input
                            required
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="e.g. Scaling bottlenecks, security compliance"
                            className={`w-full border rounded-lg px-3 py-2.5 text-xs outline-none focus:border-orange-500 transition ${
                              d ? 'bg-[#111318] border-white/5 text-white placeholder-gray-600' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'
                            }`}
                          />
                        </div>

                        {results.length > 0 && (
                          <div>
                            <label className={`text-[10px] font-bold uppercase tracking-widest block mb-1.5 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                              Link Diagnostic Scan (Optional)
                            </label>
                            <select
                              value={relatedSessionResultId}
                              onChange={(e) => setRelatedSessionResultId(e.target.value)}
                              className={`w-full border rounded-lg px-3 py-2.5 text-xs outline-none focus:border-orange-500 transition ${
                                d ? 'bg-[#111318] border-white/5 text-white' : 'bg-white border-gray-200 text-gray-900'
                              }`}
                            >
                              <option value="">— Choose scan result —</option>
                              {results.map((r) => (
                                <option key={r.sessionResultId} value={r.sessionResultId}>
                                  {labelForResult(r)}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div>
                          <label className={`text-[10px] font-bold uppercase tracking-widest block mb-1.5 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                            Special Requirements
                          </label>
                          <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Provide any specific context, operational bottlenecks, or briefing notes you want the advisor to review prior to the call."
                            rows={4}
                            className={`w-full border rounded-lg px-3 py-2.5 text-xs outline-none focus:border-orange-500 transition resize-none ${
                              d ? 'bg-[#111318] border-white/5 text-white placeholder-gray-600' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer checkout bar with Back to Packages aligned */}
                  <div className={`border-t pt-6 flex items-center justify-between gap-4 ${d ? 'border-white/5' : 'border-gray-100'}`}>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); setBookingStep(1); }}
                      className={`py-3 px-5 text-xs font-semibold transition flex items-center gap-1 ${
                        d ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      ← Back to packages
                    </button>
                    <div className="flex gap-3 justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setBookingStep(1);
                          setSelectedTier(null);
                        }}
                        className={`py-3 px-5 text-xs font-semibold transition ${
                          d ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'
                        }`}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submittingBooking}
                        className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white uppercase tracking-wider transition disabled:opacity-50"
                      >
                        {submittingBooking && <Loader className="h-4 w-4 animate-spin" />}
                        Confirm Booking
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* STEP 3: SUCCESS CONFIRMATION / PAY CHEKOUT */}
              {bookingStep === 3 && selectedTier && (
                <div className="text-center py-8 max-w-md mx-auto space-y-6 animate-fadeIn">
                  <div className={`mx-auto h-16 w-16 rounded-full border flex items-center justify-center ${
                    d ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  }`}>
                    <Check className="h-8 w-8 stroke-[3]" />
                  </div>

                  {checkoutUrl ? (
                    <>
                      <h2 className={`text-2xl font-black ${d ? 'text-white' : 'text-gray-900'}`}>Payment Secure Checkout</h2>
                      <p className={`text-xs leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                        To lock in your strategic advisory call, please
                        complete the secure card checkout using the link below.
                      </p>
                      <div className="pt-4 flex flex-col gap-2">
                        <a
                          href={checkoutUrl}
                          className="inline-flex items-center justify-center gap-2 w-full py-3.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white uppercase tracking-wider transition"
                        >
                          Redirect to Secure Payment
                          <ExternalLink className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setBookingModalOpen(false)}
                          className={`text-xs transition py-2 ${d ? 'text-gray-500 hover:text-white' : 'text-gray-500 hover:text-gray-900'}`}
                        >
                          Close Window
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className={`text-2xl font-black leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
                        Your Strategy Session is Locked In
                      </h2>
                      <p className={`text-xs leading-relaxed ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                        The Celestial Architect is preparing your deep-dive workspace. We have
                        notified the advisory team of your request.
                      </p>

                      {/* Briefing Details Card */}
                      <div className={`text-left rounded-xl border p-5 space-y-4 ${
                        d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'
                      }`}>
                        <div className="flex items-center gap-3">
                          <div className={`h-10 w-10 rounded-xl flex items-center justify-center border ${
                            d ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-emerald-100 border-emerald-200 text-emerald-600'
                          }`}>
                            <Sparkles className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className={`text-xs font-bold ${d ? 'text-white' : 'text-gray-900'}`}>
                              {selectedTier.name}
                            </h4>
                            <p className={`text-[10px] ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                              Level {selectedTier.tier} Session
                            </p>
                          </div>
                        </div>

                        <div className={`h-[1px] ${d ? 'bg-white/5' : 'bg-gray-200'}`} />

                        <div className={`grid grid-cols-2 gap-4 text-xs ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                          <div>
                            <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                              Consultation Date
                            </p>
                            <p className={`font-semibold mt-0.5 ${d ? 'text-white' : 'text-gray-900'}`}>
                              {selectedDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                            </p>
                          </div>
                          <div>
                            <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                              Scheduled Time
                            </p>
                            <p className={`font-semibold mt-0.5 ${d ? 'text-white' : 'text-gray-900'}`}>
                              {selectedTimeSlot} (CET)
                            </p>
                          </div>
                        </div>

                        <div className="pt-2">
                          <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-600' : 'text-gray-400'}`}>
                            Location
                          </p>
                          <p className={`text-xs font-semibold mt-0.5 flex items-center gap-1.5 ${
                            d ? 'text-emerald-400' : 'text-emerald-600'
                          }`}>
                            <Lock className="h-3.5 w-3.5" />
                            Strategic Advisory Call (Secure Link)
                          </p>
                        </div>
                      </div>

                      <div className="pt-4 flex flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            alert("Calendar sync configuration initiated!");
                          }}
                          className="w-full py-3.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white uppercase tracking-wider transition"
                        >
                          Sync with Calendar
                        </button>
                        <button
                          type="button"
                          onClick={() => setBookingModalOpen(false)}
                          className={`w-full py-3.5 px-4 rounded-xl border text-xs font-bold uppercase tracking-wider transition ${
                            d 
                              ? 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-white' 
                              : 'border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-900'
                          }`}
                        >
                          Go to Dashboard
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── DETAIL VIEW MODAL ─── */}
      {activeViewingBooking && (
        <ViewBookingModal
          booking={activeViewingBooking}
          onClose={() => setActiveViewingBooking(null)}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// HISTORY ROW — Past/attended/canceled bookings drawn in list format
// ─────────────────────────────────────────────────────────────────────────

function HistoryRow({
  booking,
  onOpenDetails,
}: {
  booking: ConsultationBookingPayload;
  onOpenDetails: () => void;
}) {
  const { dark: d } = useTheme();
  const [open, setOpen] = useState(false);
  const consultantName = booking.adminNotesUpdatedBy
    ? [booking.adminNotesUpdatedBy.firstName, booking.adminNotesUpdatedBy.lastName]
        .filter(Boolean)
        .join(" ")
    : "PICA Consultant";


  const feedbacks = useMemo(() => {
    if (!booking.adminNotes) return [];
    try {
      const parsed = JSON.parse(booking.adminNotes);
      if (Array.isArray(parsed)) return parsed;
      return [{ title: "Advisor Feedback", content: booking.adminNotes, updatedAt: booking.adminNotesUpdatedAt }];
    } catch (e) {
      return booking.adminNotes
        .split(/\n\n+/)
        .map((p, idx) => ({
          title: `Feedback Block #${idx + 1}`,
          content: p.trim(),
          updatedAt: booking.adminNotesUpdatedAt
        }))
        .filter(b => b.content);
    }
  }, [booking.adminNotes, booking.adminNotesUpdatedAt]);

  return (
    <div
      onClick={onOpenDetails}
      className={`rounded-xl border p-4 transition duration-200 cursor-pointer ${
        d 
          ? 'border-white/5 bg-[#111318] hover:border-white/10 hover:bg-white/[0.02]' 
          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className={`h-8 w-8 rounded-lg flex items-center justify-center border ${
            d ? 'bg-[#0c0d12] border-white/[0.05]' : 'bg-gray-100 border-gray-200'
          }`}>
            <FileText className={`h-4 w-4 ${d ? 'text-gray-500' : 'text-gray-600'}`} />
          </div>
          <div>
            <h4 className={`text-sm font-semibold leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
              {booking.topic}
            </h4>
            <p className={`text-[10px] mt-1 flex items-center gap-2 ${d ? 'text-gray-500' : 'text-gray-400'}`}>
              <span>{formatDate(booking.requestedAt)}</span>
              <span>•</span>
              <span>{booking.tier.name}</span>
            </p>
          </div>
        </div>

        {/* Notes & Actions */}
        <div className="flex items-center gap-2">
          {booking.adminNotes && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOpen(!open);
              }}
              className={`inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg border text-xs font-semibold transition ${
                d 
                  ? 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-gray-400 hover:text-white' 
                  : 'border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Notes
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              alert("Downloading notes pack...");
            }}
            className={`p-2 rounded-lg border transition ${
              d 
                ? 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-gray-400 hover:text-white' 
                : 'border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900'
            }`}
            aria-label="Download Summary"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expanded Feedback Panel */}
      {open && feedbacks.length > 0 && (
        <div 
          className={`mt-4 p-4 rounded-lg border text-xs space-y-4 animate-fadeIn ${
            d ? 'bg-[#0c0d12] border-indigo-500/10' : 'bg-indigo-50/50 border-indigo-200'
          }`} 
          onClick={(e) => e.stopPropagation()}
        >
          {feedbacks.map((f, idx) => (
            <div key={idx} className={`space-y-1 border-b pb-2 last:border-b-0 last:pb-0 ${d ? 'border-white/5' : 'border-gray-200'}`}>
              <div className={`flex items-center justify-between text-[9px] font-bold uppercase ${d ? 'text-indigo-400' : 'text-indigo-600'}`}>
                <span>{f.title || `Feedback Block #${idx + 1}`}</span>
                <span>{f.updatedAt ? formatDate(f.updatedAt) : ""}</span>
              </div>
              <p className={`leading-relaxed whitespace-pre-wrap ${d ? 'text-gray-300' : 'text-gray-700'}`}>
                {f.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// DETAIL VIEW MODAL — Displays full consultation card details + feedbacks
// ─────────────────────────────────────────────────────────────────────────

function ViewBookingModal({
  booking,
  onClose,
}: {
  booking: ConsultationBookingPayload;
  onClose: () => void;
}) {
  const { dark: d } = useTheme();
  const status = STATUS_COPY[booking.status] ?? {
    label: booking.status,
    tone: "bg-gray-500/15 text-gray-300 border border-gray-500/20",
  };

  const consultantName = booking.adminNotesUpdatedBy
    ? [booking.adminNotesUpdatedBy.firstName, booking.adminNotesUpdatedBy.lastName]
        .filter(Boolean)
        .join(" ")
    : "PICA Consultant";

  const feedbacks = useMemo(() => {
    if (!booking.adminNotes) return [];
    try {
      const parsed = JSON.parse(booking.adminNotes);
      if (Array.isArray(parsed)) return parsed;
      return [{ title: "Advisor Feedback", content: booking.adminNotes, updatedAt: booking.adminNotesUpdatedAt }];
    } catch (e) {
      return booking.adminNotes
        .split(/\n\n+/)
        .map((p, idx) => ({
          title: `Feedback Block #${idx + 1}`,
          content: p.trim(),
          updatedAt: booking.adminNotesUpdatedAt
        }))
        .filter(b => b.content);
    }
  }, [booking.adminNotes, booking.adminNotesUpdatedAt]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto animate-fadeIn">
      <div className={`relative w-full max-w-2xl rounded-2xl border shadow-2xl flex flex-col max-h-[90vh] ${
        d ? 'border-white/10 bg-[#0c0e14]' : 'border-gray-200 bg-white'
      }`}>
        {/* Modal Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${d ? 'border-white/5' : 'border-gray-100'}`}>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                d ? status.tone : (
                  booking.status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                  booking.status === "REQUESTED" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                  booking.status === "ATTENDED" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                  booking.status === "NO_SHOW" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                  "bg-gray-100 text-gray-700 border border-gray-200"
                )
              }`}
            >
              {status.label}
            </span>
            <span className={`text-xs font-semibold ${d ? 'text-gray-500' : 'text-gray-500'}`}>
              Advisory Booking Details
            </span>
          </div>
          <button
            onClick={onClose}
            className={`rounded-lg p-1 transition ${
              d ? 'text-gray-500 hover:text-white hover:bg-white/5' : 'text-gray-400 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Main Title / Topic */}
          <div>
            <h2 className={`text-xl md:text-2xl font-black leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
              {booking.topic}
            </h2>
            <p className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs ${d ? 'text-gray-500' : 'text-gray-500'}`}>
              <span>{booking.tier.name}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {booking.tier.durationMinutes} min
              </span>
              <span>·</span>
              <span>Requested {formatDate(booking.requestedAt)}</span>
            </p>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Advisor Assigned */}
            <div className={`p-4 rounded-xl border ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'}`}>
              <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                Assigned Advisor
              </p>
              <div className="flex items-center gap-3 mt-2">
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center border ${
                  d ? 'bg-orange-500/10 border-orange-500/20 text-orange-400' : 'bg-orange-100 border-orange-200 text-orange-500'
                }`}>
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h4 className={`text-sm font-bold leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
                    {consultantName === "PICA Consultant" ? "PICA Advisory Team" : consultantName}
                  </h4>
                  <p className={`text-[10px] ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                    {consultantName === "PICA Consultant" ? "Strategic Advisory Division" : "PICA Advisor"}
                  </p>
                </div>
              </div>
            </div>

            {/* Schedule Slot */}
            <div className={`p-4 rounded-xl border flex flex-col justify-between ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'}`}>
              <div>
                <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Scheduled Time
                </p>
                <p className={`text-sm font-bold mt-2 ${d ? 'text-white' : 'text-gray-900'}`}>
                  {booking.scheduledAt ? formatDateTime(booking.scheduledAt) : "Awaiting slots assignment"}
                </p>
              </div>
              {booking.status === "CONFIRMED" && booking.meetingLink && (
                <a
                  href={booking.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className={`mt-2 text-xs font-semibold flex items-center gap-1 ${
                    d ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-600 hover:text-emerald-700'
                  }`}
                >
                  Join Meeting URL <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Briefing notes context */}
            {booking.notes && (
              <div className={`p-4 rounded-xl border md:col-span-2 ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'}`}>
                <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Briefing Notes & Context
                </p>
                <p className={`text-xs mt-2 leading-relaxed whitespace-pre-wrap ${d ? 'text-gray-300' : 'text-gray-700'}`}>
                  {booking.notes}
                </p>
              </div>
            )}

            {/* Preferred times options */}
            {booking.preferredTimes && (
              <div className={`p-4 rounded-xl border md:col-span-2 ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'}`}>
                <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Preferred Availability Slots
                </p>
                <p className={`text-xs mt-1 ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                  {booking.preferredTimes}
                </p>
              </div>
            )}

            {/* Linked result */}
            {booking.relatedResult && (
              <div className={`p-4 rounded-xl border md:col-span-2 ${d ? 'border-white/5 bg-[#111318]' : 'border-gray-200 bg-gray-50'}`}>
                <p className={`text-[9px] uppercase tracking-wider font-bold ${d ? 'text-gray-500' : 'text-gray-400'}`}>
                  Linked Diagnostic Scan
                </p>
                <div className={`mt-2 flex items-center gap-3 p-3 rounded-lg border ${
                  d ? 'bg-[#0a0d13] border-white/5' : 'bg-white border-gray-200'
                }`}>
                  <Sparkles className="h-4 w-4 text-orange-500" />
                  <div className={`text-xs ${d ? 'text-gray-300' : 'text-gray-700'}`}>
                    <span className={`font-semibold ${d ? 'text-white' : 'text-gray-900'}`}>
                      {booking.relatedResult.pillarCode || "System-wide"} Scan
                    </span>{" "}
                    • Phase {booking.relatedResult.phase === "PHASE2B" ? "2B" : "2A"} •{" "}
                    <span className={bandColor(booking.relatedResult.colorBand)}>
                      {Math.round(booking.relatedResult.totalScore)} Score ({booking.relatedResult.colorBand})
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Feedback Section (feedbacks as blocks list) */}
          <div className="pt-2">
            <h3 className={`text-xs font-bold uppercase tracking-widest mb-3 ${d ? 'text-gray-500' : 'text-gray-400'}`}>
              Advisor Feedbacks
            </h3>
            {feedbacks.length > 0 ? (
              <div className="space-y-3">
                {feedbacks.map((block, idx) => (
                  <div
                    key={block.id || idx}
                    className={`p-4 rounded-xl border space-y-2 relative ${
                      d ? 'border-indigo-500/10 bg-indigo-500/[0.02]' : 'border-indigo-200 bg-indigo-50/50'
                    }`}
                  >
                    <div className={`flex items-center justify-between text-[9px] font-bold uppercase tracking-wider ${
                      d ? 'text-indigo-400' : 'text-indigo-600'
                    }`}>
                      <span>{block.title || `Feedback Block #${idx + 1}`}</span>
                      <span>
                        {block.updatedAt ? formatDate(block.updatedAt) : ""}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed whitespace-pre-wrap ${d ? 'text-gray-200' : 'text-gray-700'}`}>
                      {block.content}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`rounded-xl border border-dashed p-6 text-center ${
                d ? 'border-white/5 bg-white/[0.01]' : 'border-gray-200 bg-gray-50/50'
              }`}>
                <MessageSquare className={`h-6 w-6 mx-auto mb-2 ${d ? 'text-gray-600' : 'text-gray-400'}`} />
                <p className={`text-xs ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                  No briefing notes or feedbacks have been recorded yet. They will appear here once
                  provided by the advisor.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className={`px-6 py-4 border-t flex justify-end ${
          d ? 'border-white/5 bg-[#0a0d13]' : 'border-gray-100 bg-gray-50'
        }`}>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white uppercase tracking-wider transition"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}
