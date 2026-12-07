"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { getPhaseLabel } from "@/lib/phaseLabels";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  CreditCard,
  Building2,
  MapPin,
  User,
  ChevronDown,
  Users,
  Banknote,
  Info,
  Loader,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  XCircle
} from "lucide-react";
import {
  AuthUser,
  getStoredUser,
  getMe,
  updateUserProfile,
  updateUserBusiness,
  verifyUserEmail,
  uploadAvatar as uploadAvatarApi,
  getMyBillingHistory,
  getMySubscription,
  cancelMySubscription,
  deleteMyAccount,
  type MySubscriptionPayload
} from "@/lib/authClient";
import { formatMoney, type Currency } from "@/lib/utils";
import { useTheme } from "@/components/ThemeContext";
import { useToast } from "@/components/ToastContext";

type Tab = "Profile" | "Business Info" | "Billing";

const TABS: Tab[] = [
  "Profile",
  "Business Info",
  "Billing"
];

export default function DashboardSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader className="w-6 h-6 animate-spin text-teal-400" />
        </div>
      }
    >
      <DashboardSettingsPageInner />
    </Suspense>
  );
}

function DashboardSettingsPageInner() {
  const { dark } = useTheme();
  const d = dark;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast, success, error } = useToast();
  // Outer tab persists via ?tab=Billing; defaults to Profile. Reading the
  // param on mount lets the /dashboard/plans "Manage subscription →" link
  // land deep on Billing → Subscription without an extra click.
  const initialTab: Tab = (() => {
    const t = searchParams.get("tab");
    return t === "Profile" || t === "Business Info" || t === "Billing"
      ? t
      : "Profile";
  })();
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any | null>(null);

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "Profile") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    // Clear the billingTab hint when leaving Billing so it doesn't linger
    // and snap the next visit back to Subscription unexpectedly.
    if (tab !== "Billing") params.delete("billingTab");
    const qs = params.toString();
    router.replace(qs ? `/dashboard/settings?${qs}` : "/dashboard/settings", {
      scroll: false,
    });
  };

  // Keep the active tab in sync when the URL changes outside the tab buttons,
  // e.g. the dashboard onboarding tour deep-linking to Business Info/Billing.
  useEffect(() => {
    const t = searchParams.get("tab");
    const next: Tab =
      t === "Profile" || t === "Business Info" || t === "Billing"
        ? t
        : "Profile";
    setActiveTab((current) => (current === next ? current : next));
  }, [searchParams]);

  const fetchUserData = async () => {
    try {
      const res = await getMe();
      if (res.data?.user) {
        setUser(res.data.user);
      } else {
        const stored = getStoredUser();
        if (stored) setUser(stored);
      }
    } catch (err) {
      const stored = getStoredUser();
      if (stored) setUser(stored);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader className="w-6 h-6 animate-spin text-teal-400" />
      </div>
    );
  }

  return (
    <div className={`max-w-4xl mx-auto px-4 md:px-6 py-6 min-h-screen transition-colors duration-200 ${d ? 'text-white bg-[#0d1117]' : 'text-gray-900 bg-gray-50'}`}>
      {/* Centralized Tabs */}
      <div data-tour="settings-tabs" className={`flex justify-center border-b pb-4 mb-8 overflow-x-auto scrollbar-hide ${d ? 'border-white/5' : 'border-gray-200'}`}>
        <div className="flex gap-3 sm:gap-8 justify-center">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`whitespace-nowrap text-sm font-semibold transition pb-2 relative ${
                activeTab === tab
                  ? (d ? "text-orange-400 font-bold" : "text-orange-600 font-bold")
                  : (d ? "text-gray-500 hover:text-gray-300" : "text-gray-500 hover:text-gray-800")
              }`}
            >
              {tab}
              {activeTab === tab && (
                <span className={`absolute bottom-0 left-0 right-0 h-[2px] rounded-full ${d ? 'bg-orange-400' : 'bg-orange-500'}`} />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {activeTab === "Profile" && <ProfileSettings initialUser={user} onUpdate={fetchUserData} />}
      {activeTab === "Business Info" && <BusinessInfoSettings initialUser={user} onUpdate={fetchUserData} />}
      {activeTab === "Billing" && <BillingSettings />}
    </div>
  );
}

// Helper to resize/compress images client-side using canvas
const resizeImage = (file: File, maxWidth = 400, maxHeight = 400, quality = 0.8): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const resizedFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              resolve(resizedFile);
            } else {
              resolve(file);
            }
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

// ─── Profile Settings ────────────────────────────────────────────────────────
function ProfileSettings({ initialUser, onUpdate }: { initialUser: any, onUpdate: () => void }) {
  const { dark } = useTheme();
  const d = dark;
  const { toast, success, error } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form Fields State
  const [firstName, setFirstName] = useState(initialUser?.firstName || "");
  const [lastName, setLastName] = useState(initialUser?.lastName || "");
  const [phone, setPhone] = useState(initialUser?.phone || "");
  const [email, setEmail] = useState(initialUser?.email || "");
  const [isVerified, setIsVerified] = useState(initialUser?.isVerified || false);
  const [avatarUrl, setAvatarUrl] = useState(initialUser?.avatarUrl || "");

  // Combined name used for the header display and avatar initials.
  const displayName = `${firstName} ${lastName}`.trim();

  useEffect(() => {
    if (initialUser) {
      setFirstName(initialUser.firstName || "");
      setLastName(initialUser.lastName || "");
      setPhone(initialUser.phone || "");
      setEmail(initialUser.email || "");
      setIsVerified(initialUser.isVerified || false);
      setAvatarUrl(initialUser.avatarUrl || "");
    }
  }, [initialUser]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (initialUser) {
      setFirstName(initialUser.firstName || "");
      setLastName(initialUser.lastName || "");
      setPhone(initialUser.phone || "");
      setEmail(initialUser.email || "");
      setIsVerified(initialUser.isVerified || false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await updateUserProfile({
        firstName,
        lastName,
        phone,
        email,
      });

      if (res.error) {
        error(res.error.message ?? "Failed to save profile.");
      } else {
        setIsEditing(false);
        onUpdate();
        success("Profile changes saved successfully!");
      }
    } catch (err) {
      error("An unexpected error occurred while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      const res = await deleteMyAccount();
      if (res.error) {
        error(res.error.message ?? "Failed to delete account.");
      } else {
        success("Your account has been deleted successfully.");
        // Redirect to login or home
        window.location.href = "/Auth/login";
      }
    } catch (err) {
      error("An unexpected error occurred while deleting your account.");
    } finally {
      setDeletingAccount(false);
      setShowDeleteModal(false);
    }
  };

  const handleVerifyEmail = async () => {
    try {
      const res = await verifyUserEmail();
      if (res.error) {
        error(res.error.message ?? "Failed to verify email.");
      } else {
        setIsVerified(true);
        onUpdate();
        success("Verification successful! Email verified.");
      }
    } catch (err) {
      error("An error occurred during email verification.");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploading(true);
    try {
      // Resize and compress Chosen Image using client-side canvas
      const file = await resizeImage(rawFile).catch(err => {
        console.error("Canvas compression failed, falling back to original file", err);
        return rawFile;
      });

      // Strict 2MB Guard (file size is in bytes)
      const MAX_SIZE = 2 * 1024 * 1024;
      if (file.size > MAX_SIZE) {
        error("Profile picture upload is limited to a maximum of 2MB. Please select a smaller file.");
        if (fileInputRef.current) fileInputRef.current.value = "";
        setUploading(false);
        return;
      }

      const res = await uploadAvatarApi(file);
      if (res.error) {
        error(res.error.message ?? "Failed to upload profile picture.");
      } else if (res.data?.avatarUrl) {
        setAvatarUrl(res.data.avatarUrl);
        onUpdate();
        success("Profile picture uploaded successfully!");
      }
    } catch (err) {
      error("An error occurred while uploading your profile picture.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const triggerFileInput = () => {
    if (isEditing && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Derive a human-readable role label from the enum value
  const rawRole = initialUser?.role as string | undefined;
  const roleLabel =
    rawRole === "ADMIN" ? "Admin" :
    rawRole === "USER"  ? "User"  :
    rawRole             ? rawRole  : "User";

  // Role badge colour — orange for Admin, teal for User
  const roleBadgeClass =
    rawRole === "ADMIN"
      ? (d ? "bg-orange-500/20 text-orange-400 border border-orange-500/20" : "bg-orange-50 text-orange-600 border border-orange-200")
      : (d ? "bg-teal-500/20 text-teal-400 border border-teal-500/20" : "bg-teal-50 text-teal-600 border border-teal-200");

  return (
    <div data-tour="settings-profile" className="space-y-6">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        accept="image/*" 
        className="hidden" 
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className={`text-3xl md:text-4xl font-bold mb-2 ${d ? 'text-white' : 'text-gray-900'}`}>
            Profile Settings
          </h1>
          <p className={`text-sm ${d ? 'text-gray-400' : 'text-gray-500'}`}>
            Update your personal information and how others see you.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!isEditing ? (
            <button
              onClick={handleEdit}
              className="px-5 py-2.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition"
            >
              Edit Profile
            </button>
          ) : (
            <>
              <button
                onClick={handleCancel}
                disabled={saving || uploading}
                className={`px-5 py-2.5 rounded-full border text-sm font-semibold transition disabled:opacity-50 ${
                  d ? 'border-white/10 text-white hover:bg-white/5' : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || uploading}
                className="px-5 py-2.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <Loader className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── TOP CARD: Avatar + Identity (full-width, horizontal) ── */}
      <div className={`rounded-xl border p-6 sm:p-8 relative overflow-hidden shadow-lg ${
        d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200'
      }`}>
        {/* Decorative glows */}
        <div className="absolute top-0 right-0 w-56 h-56 bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-teal-500/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar */}
          <div className="relative flex-shrink-0 group">
            {uploading ? (
              <div className={`w-24 h-24 rounded-full flex items-center justify-center ring-4 ${
                d ? 'bg-gray-800 ring-[#0d1117]' : 'bg-gray-200 ring-gray-100'
              }`}>
                <Loader className="w-6 h-6 animate-spin text-teal-400" />
              </div>
            ) : avatarUrl ? (
              <div className={`relative w-24 h-24 rounded-full ring-4 overflow-hidden group ${
                d ? 'ring-[#0d1117]' : 'ring-gray-100'
              }`}>
                <img
                  src={avatarUrl}
                  alt="Profile Avatar"
                  onClick={triggerFileInput}
                  className={`w-full h-full object-cover transition duration-300 ${isEditing ? 'cursor-pointer group-hover:brightness-50' : ''}`}
                />
                {isEditing && (
                  <div
                    onClick={triggerFileInput}
                    className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center cursor-pointer text-white text-[10px] font-bold uppercase tracking-wider"
                  >
                    <Camera className="w-5 h-5 mb-1 text-orange-400" />
                    Upload
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={triggerFileInput}
                className={`w-24 h-24 rounded-full bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-3xl font-bold text-white ring-4 relative overflow-hidden group ${
                  d ? 'ring-[#0d1117]' : 'ring-gray-100'
                } ${isEditing ? 'cursor-pointer' : ''}`}
              >
                <span className={`transition duration-300 ${isEditing ? 'group-hover:opacity-0' : ''}`}>
                  {displayName ? displayName.substring(0, 2).toUpperCase() : "AJ"}
                </span>
                {isEditing && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center cursor-pointer text-white text-[10px] font-bold uppercase tracking-wider">
                    <Camera className="w-5 h-5 mb-1 text-orange-400" />
                    Upload
                  </div>
                )}
              </div>
            )}

            {/* Camera badge — click to upload */}
            {isEditing && (
              <button
                onClick={triggerFileInput}
                title="Change profile picture"
                className={`absolute bottom-0 right-0 w-8 h-8 rounded-full bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center shadow-lg transition border-2 z-10 ${
                  d ? 'border-[#111827]' : 'border-white'
                }`}
              >
                <Camera className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Name, role badge, email, verification */}
          <div className="flex flex-col items-center sm:items-start gap-2 flex-1 min-w-0">
            <h3 className={`text-xl font-bold truncate max-w-full ${d ? 'text-white' : 'text-gray-900'}`}>
              {displayName || "Alex James"}
            </h3>
            <span className={`inline-flex items-center px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${roleBadgeClass}`}>
              {roleLabel}
            </span>
            <p className={`text-sm truncate max-w-full mt-1 ${d ? 'text-gray-400' : 'text-gray-600'}`}>{email}</p>

            {isVerified ? (
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${d ? 'text-teal-400' : 'text-teal-600'}`}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Email Verified
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${d ? 'text-amber-400' : 'text-amber-600'}`}>
                Email Not Verified
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── BOTTOM CARD: General Info form ── */}
      <div className={`rounded-xl border p-6 md:p-8 relative ${
        d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <div className="absolute top-0 right-0 w-48 h-48 bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex items-center gap-3 mb-6 relative z-10">
          <User className="w-5 h-5 text-orange-400" />
          <h2 className={`text-lg font-bold ${d ? 'text-white' : 'text-gray-900'}`}>
            General Information
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6 relative z-10">
          <div>
            <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
              FIRST NAME
            </label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              disabled={!isEditing}
              placeholder="First name"
              className={`w-full px-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 disabled:cursor-not-allowed ${
                d ? 'bg-[#0d1117] border-white/5 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400'
              }`}
            />
          </div>
          <div>
            <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
              LAST NAME
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              disabled={!isEditing}
              placeholder="Last name"
              className={`w-full px-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 disabled:cursor-not-allowed ${
                d ? 'bg-[#0d1117] border-white/5 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400'
              }`}
            />
          </div>
          <div className="md:col-span-2">
            <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
              PHONE NUMBER
            </label>
            <div className="relative">
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!isEditing}
                className={`w-full px-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 pr-10 disabled:opacity-60 disabled:cursor-not-allowed ${
                  d ? 'bg-[#0d1117] border-white/5 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400'
                }`}
              />
              <PhoneIcon className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 ${d ? 'text-gray-500' : 'text-gray-400'}`} />
            </div>
          </div>
        </div>

        <div className="relative z-10">
          <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
            EMAIL ADDRESS
          </label>
          <div className="relative">
            <input
              type="email"
              value={email}
              readOnly
              onClick={() => {
                alert("Please contact support at support@beauvisiongroup.com if you want to change your email address.");
              }}
              className={`w-full px-4 py-3 rounded-lg border text-sm focus:outline-none transition duration-300 pr-36 opacity-60 cursor-pointer ${
                d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            />
            {isVerified ? (
              <span className={`absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                d ? 'bg-teal-500/20 text-teal-400 border border-teal-500/10' : 'bg-teal-50 text-teal-600 border border-teal-200'
              }`}>
                <CheckCircle2 className="w-3 h-3" /> VERIFIED
              </span>
            ) : (
              <button
                onClick={handleVerifyEmail}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-3 py-1 rounded text-[10px] font-bold uppercase bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-500/10 transition duration-300"
              >
                VERIFY EMAIL
              </button>
            )}
          </div>
          <p className={`text-xs mt-2 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
            Primary email for account access and critical notifications.
          </p>
        </div>
      </div>

      {/* Danger Zone */}
      <div className={`mt-12 p-6 rounded-xl border ${d ? 'border-red-500/20 bg-red-500/5' : 'border-red-200 bg-red-50/50'}`}>
        <h3 className={`text-lg font-bold mb-2 ${d ? 'text-red-400' : 'text-red-600'}`}>Danger Zone</h3>
        <p className={`text-sm mb-4 ${d ? 'text-gray-400' : 'text-gray-600'}`}>
          Once you delete your account, there is no going back. Please be certain.
        </p>
        <button
          onClick={() => setShowDeleteModal(true)}
          className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${
            d ? 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500 hover:text-white' : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-600 hover:text-white'
          }`}
        >
          Delete Account
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4" onClick={() => !deletingAccount && setShowDeleteModal(false)}>
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${d ? 'bg-[#111827] border-red-500/30' : 'bg-white border-red-200'}`} onClick={(e) => e.stopPropagation()}>
            <div className={`w-12 h-12 rounded-full border flex items-center justify-center mb-4 ${d ? 'bg-red-500/10 border-red-500/30' : 'bg-red-50 border-red-200'}`}>
              <Info className={`w-6 h-6 ${d ? 'text-red-400' : 'text-red-600'}`} />
            </div>
            <h2 className={`text-xl font-bold mb-2 ${d ? 'text-white' : 'text-gray-900'}`}>Delete Account?</h2>
            <p className={`text-sm mb-6 ${d ? 'text-gray-400' : 'text-gray-600'}`}>
              Are you sure you want to delete your account? This action cannot be undone. All your personal data will be permanently removed.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={deletingAccount}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition disabled:opacity-50 ${
                  d ? 'border-white/10 text-white hover:bg-white/5' : 'border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-red-500 hover:bg-red-600 text-white transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {deletingAccount && <Loader className="w-4 h-4 animate-spin" />}
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PhoneIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

// ─── Business Info Settings ──────────────────────────────────────────────────
function BusinessInfoSettings({ initialUser, onUpdate }: { initialUser: any, onUpdate: () => void }) {
  const { dark } = useTheme();
  const d = dark;
  const { toast, success, error } = useToast();
  const [businessName, setBusinessName] = useState(initialUser?.businessName || "");
  const [industry, setIndustry] = useState(initialUser?.industry || "");
  const [country, setCountry] = useState(initialUser?.country || "");
  const [stateVal, setStateVal] = useState(initialUser?.state || "");
  const [years, setYears] = useState(initialUser?.operatingYears || "");
  const [staffSize, setStaffSize] = useState(initialUser?.staffSize || "");
  const [revenue, setRevenue] = useState(initialUser?.annualRevenue || "");

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Countries and cascading states loading
  const [countriesData, setCountriesData] = useState<any[]>([]);
  const [apiFailed, setApiFailed] = useState(false);
  const [loadingCountries, setLoadingCountries] = useState(false);

  useEffect(() => {
    const fetchCountries = async () => {
      setLoadingCountries(true);
      try {
        const res = await fetch("https://countriesnow.space/api/v0.1/countries/states");
        const json = await res.json();
        if (json && !json.error && Array.isArray(json.data)) {
          const sorted = [...json.data].sort((a: any, b: any) => a.name.localeCompare(b.name));
          setCountriesData(sorted);
        } else {
          setApiFailed(true);
        }
      } catch (err) {
        console.error("Error fetching countries API:", err);
        setApiFailed(true);
      } finally {
        setLoadingCountries(false);
      }
    };
    fetchCountries();
  }, []);

  useEffect(() => {
    if (initialUser) {
      setBusinessName(initialUser.businessName || "");
      setIndustry(initialUser.industry || "");
      setCountry(initialUser.country || "");
      setStateVal(initialUser.state || "");
      setYears(initialUser.operatingYears || "");
      setStaffSize(initialUser.staffSize || "");
      setRevenue(initialUser.annualRevenue || "");
    }
  }, [initialUser]);

  const handleSave = async () => {
    if (staffSize && !/^\d+$/.test(staffSize.trim())) {
      alert("Number of staff must be a whole number (no decimals).");
      return;
    }
    setSaving(true);
    try {
      const res = await updateUserBusiness({
        businessName,
        industry,
        country,
        state: stateVal || null,
        operatingYears: years,
        staffSize,
        annualRevenue: revenue,
      });

      if (res.error) {
        alert(res.error.message);
      } else {
        setIsEditing(false);
        onUpdate();
        alert("Business info configuration saved!");
      }
    } catch (err) {
      alert("An error occurred while saving business info.");
    } finally {
      setSaving(false);
    }
  };

  // Find selected country states/cities
  const selectedCountryObj = countriesData.find((c: any) => c.name === country);
  const statesList = selectedCountryObj?.states || [];

  return (
    <div data-tour="settings-business" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className={`text-3xl md:text-4xl font-bold mb-2 ${d ? 'text-white' : 'text-gray-900'}`}>
            Business Information
          </h1>
          <p className={`text-sm ${d ? 'text-gray-400' : 'text-gray-500'}`}>
            Detailed organizational metrics and identity parameters.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!isEditing ? (
            <button
              onClick={() => setIsEditing(true)}
              className="px-5 py-2.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition"
            >
              Edit Business Info
            </button>
          ) : (
            <>
              <button
                onClick={() => setIsEditing(false)}
                disabled={saving}
                className={`px-5 py-2.5 rounded-full border text-sm font-semibold transition disabled:opacity-50 ${
                  d ? 'border-white/10 text-white hover:bg-white/5' : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <Loader className="w-4 h-4 animate-spin" />}
                Save Configuration
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Core Identity - Span 2 */}
        <div className={`md:col-span-2 rounded-xl border p-6 md:p-8 space-y-6 relative overflow-hidden ${
          d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className={`flex items-center justify-between border-b pb-4 mb-4 relative z-10 ${
            d ? 'border-white/5' : 'border-gray-100'
          }`}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                d ? 'bg-orange-500/10 border-orange-500/20' : 'bg-orange-50 border-orange-200'
              }`}>
                <Building2 className="w-6 h-6 text-orange-400" />
              </div>
              <div>
                <h2 className={`text-lg font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Core Identity</h2>
                <p className={`text-xs ${d ? 'text-gray-400' : 'text-gray-500'}`}>Update your business details</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                BUSINESS NAME
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                disabled={!isEditing}
                className={`w-full px-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                  d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                }`}
              />
            </div>
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                INDUSTRY
              </label>
              <div className="relative">
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  disabled={!isEditing}
                  className={`w-full px-4 py-3 rounded-lg border text-sm appearance-none focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                    d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}
                >
                  <option value="" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Select Industry</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Aerospace &amp; Engineering</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Software &amp; Technology</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Financial Services</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Healthcare &amp; Life Sciences</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Retail &amp; E-commerce</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Manufacturing &amp; Logistics</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Professional Services &amp; Consulting</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Education &amp; EdTech</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Agriculture &amp; Food Technology</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Energy, Utilities &amp; CleanTech</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Marketing, Media &amp; Entertainment</option>
                  <option className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Real Estate &amp; Construction</option>
                </select>
                <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${d ? 'text-gray-500' : 'text-gray-400'}`} />
              </div>
            </div>
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                COUNTRY
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-orange-400 pointer-events-none" />
                {loadingCountries ? (
                  <div className={`w-full pl-10 pr-4 py-3 rounded-lg border text-sm flex items-center gap-2 ${
                    d ? 'bg-[#0d1117] border-white/5 text-gray-400' : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}>
                    <Loader className="w-4 h-4 animate-spin text-orange-500" /> Fetching countries...
                  </div>
                ) : apiFailed ? (
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    disabled={!isEditing}
                    placeholder="Enter Country"
                    className={`w-full pl-10 pr-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                      d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                    }`}
                  />
                ) : (
                  <select
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setStateVal("");
                    }}
                    disabled={!isEditing}
                    className={`w-full pl-10 pr-10 py-3 rounded-lg border text-sm appearance-none focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                      d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                    }`}
                  >
                    <option value="" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Select Country</option>
                    {countriesData.map((c: any) => (
                      <option key={c.name} value={c.name} className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                {!loadingCountries && !apiFailed && (
                  <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${d ? 'text-gray-500' : 'text-gray-400'}`} />
                )}
              </div>
            </div>
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                STATE / PROVINCE
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-orange-400 pointer-events-none" />
                {apiFailed || statesList.length === 0 ? (
                  <input
                    type="text"
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    disabled={!isEditing}
                    placeholder="Enter State/Province"
                    className={`w-full pl-10 pr-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                      d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                    }`}
                  />
                ) : (
                  <select
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    disabled={!isEditing}
                    className={`w-full pl-10 pr-10 py-3 rounded-lg border text-sm appearance-none focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                      d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                    }`}
                  >
                    <option value="" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Select State/Province</option>
                    {statesList.map((s: any) => (
                      <option key={s.name} value={s.name} className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
                {!(apiFailed || statesList.length === 0) && (
                  <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${d ? 'text-gray-500' : 'text-gray-400'}`} />
                )}
              </div>
            </div>
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                YEARS IN OPERATION
              </label>
              <div className="relative">
                <select
                  value={years}
                  onChange={(e) => setYears(e.target.value)}
                  disabled={!isEditing}
                  className={`w-full px-4 py-3 rounded-lg border text-sm appearance-none focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                    d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}
                >
                  <option value="" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Select Years</option>
                  <option value="0-1 Years" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>0-1 Years</option>
                  <option value="1-3 Years" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>1-3 Years</option>
                  <option value="3-5 Years" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>3-5 Years</option>
                  <option value="5-10 Years" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>5-10 Years</option>
                  <option value="10+ Years" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>10+ Years</option>
                </select>
                <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${d ? 'text-gray-500' : 'text-gray-400'}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Metrics - Span 1 */}
        <div className="space-y-6">
          {/* Human Capital */}
          <div className={`rounded-xl border p-6 shadow-lg relative overflow-hidden ${
            d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200'
          }`}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/5 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center gap-2 mb-6 relative z-10">
              <Users className="w-4 h-4 text-orange-400" />
              <h3 className={`text-sm font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Human Capital</h3>
            </div>
            <div className="space-y-4 relative z-10">
              <div>
                <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                  NUMBER OF STAFF
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={staffSize}
                  onKeyDown={(e) => {
                    if ([".", "e", "E", "+", "-"].includes(e.key)) {
                      e.preventDefault();
                    }
                  }}
                  onChange={(e) => setStaffSize(e.target.value.replace(/[^\d]/g, ""))}
                  disabled={!isEditing}
                  className={`w-full px-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                    d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Revenue Tier */}
          <div className={`rounded-xl border p-6 shadow-lg relative overflow-hidden ${
            d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200'
          }`}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/5 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center gap-2 mb-4 relative z-10">
              <Banknote className="w-4 h-4 text-orange-400" />
              <h3 className={`text-sm font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Revenue Metrics</h3>
            </div>
            <div className="relative z-10">
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-gray-500' : 'text-gray-600'}`}>
                ANNUAL RANGE (USD)
              </label>
              <div className="relative">
                <select
                  value={revenue}
                  onChange={(e) => setRevenue(e.target.value)}
                  disabled={!isEditing}
                  className={`w-full px-4 py-3 rounded-lg border text-sm appearance-none focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition duration-300 disabled:opacity-60 ${
                    d ? 'bg-[#0d1117] border-white/5 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}
                >
                  <option value="$10M - $50M" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>$10M - $50M</option>
                  <option value="Under $5M" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Under $5M</option>
                  <option value="$5M - $10M" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>$5M - $10M</option>
                  <option value="Over $50M" className={d ? "bg-[#111827] text-white" : "bg-white text-gray-900"}>Over $50M</option>
                </select>
                <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${d ? 'text-gray-500' : 'text-gray-400'}`} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`flex flex-col md:flex-row items-center justify-between gap-4 mt-8 pt-6 border-t text-xs ${
        d ? 'border-white/5 text-gray-500' : 'border-gray-200 text-gray-500'
      }`}>
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-orange-400" />
          Last updated: Mar 24, 2026. Configured values are used for diagnostics tailoring.
        </div>
      </div>


    </div>
  );
}

// ─── Billing & Subscription Settings ─────────────────────────────────────────
// Mirrors STATUS_COPY from /dashboard/plans. Kept here so the lifted
// ManageView sub-tab is self-contained and doesn't import from /plans.
const SUBSCRIPTION_STATUS_COPY: Record<string, { label: string; tone: string }> = {
  ACTIVE: { label: "Active", tone: "bg-emerald-500/15 text-emerald-300" },
  PAST_DUE: { label: "Past due", tone: "bg-amber-500/15 text-amber-300" },
  CANCELLED: { label: "Cancelled", tone: "bg-rose-500/15 text-rose-300" },
  EXPIRED: { label: "Expired", tone: "bg-gray-500/15 text-gray-300" },
};

const formatSubscriptionDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

type BillingSubTab = "History" | "Subscription";

function BillingSettings() {
  const { dark } = useTheme();
  const d = dark;
  const { toast, success, error } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialBillingTab: BillingSubTab =
    searchParams.get("billingTab") === "Subscription" ? "Subscription" : "History";
  const [billingTab, setBillingTab] = useState<BillingSubTab>(initialBillingTab);

  const handleBillingTabChange = (tab: BillingSubTab) => {
    setBillingTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "History") {
      params.delete("billingTab");
    } else {
      params.set("billingTab", tab);
    }
    // Make sure the outer ?tab=Billing sticks so a refresh on this sub-tab
    // doesn't bounce the user back to Profile.
    params.set("tab", "Billing");
    router.replace(`/dashboard/settings?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    const next: BillingSubTab =
      searchParams.get("billingTab") === "Subscription" ? "Subscription" : "History";
    setBillingTab((current) => (current === next ? current : next));
  }, [searchParams]);

  return (
    <div data-tour="settings-billing" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className={`text-sm ${d ? "text-gray-400" : "text-gray-600"}`}>
          Manage your subscription, invoices, and payment methods in one place.
        </p>
        <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
          <Link
            href="/dashboard/plans"
            className="inline-flex items-center gap-2 text-orange-500 hover:text-orange-400 transition"
          >
            Compare plans <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/dashboard/subscription"
            className="inline-flex items-center gap-2 text-orange-500 hover:text-orange-400 transition"
          >
            Buy a one-off scan <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Sub-tab strip — mirrors the pattern admin/settings uses for its
          internal nested tabs (Roles / Personal info). Sits inside the
          outer Billing tab so the page reads as one product. */}
      <div className={`flex gap-2 p-1 rounded-xl border w-fit ${
        d ? 'bg-[#0d1117] border-white/5' : 'bg-gray-100 border-gray-200'
      }`}>
        {(["History", "Subscription"] as const).map((key) => (
          <button
            key={key}
            onClick={() => handleBillingTabChange(key)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              billingTab === key
                ? "bg-orange-500 text-white"
                : (d ? "text-gray-400 hover:text-white" : "text-gray-600 hover:text-gray-900")
            }`}
          >
            {key === "History" ? "Billing history" : "Subscription"}
          </button>
        ))}
      </div>

      {billingTab === "History" ? <BillingHistoryView /> : <SubscriptionManageView />}
    </div>
  );
}

function BillingHistoryView() {
  const { dark } = useTheme();
  const d = dark;
  const [latestPlan, setLatestPlan] = useState("2A - Strategic Scan");
  
  // Billing history state
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  
  // Pagination State
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const fetchBillingHistory = async (pageIndex: number) => {
    setLoadingHistory(true);
    try {
      const res = await getMyBillingHistory(pageIndex, 10);
      if (res.data) {
        setHistory(res.data.payments);
        setPage(res.data.page);
        setTotalPages(res.data.totalPages);
        setTotalItems(res.data.total);
        
        // Update the current plan label based on the most recent successful payment
        const successfulPayment = res.data.payments.find((p: any) => p.status === "SUCCESS");
        if (successfulPayment) {
          const planLabel = successfulPayment.plan === "PHASE2B_PILLAR" ? `${getPhaseLabel("PHASE2B")} Module` : getPhaseLabel("PHASE2A");
          setLatestPlan(planLabel);
        }
      }
    } catch (err) {
      console.error("Error loading billing records:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchBillingHistory(1);
  }, []);

  // Billing history shows each payment in whatever currency it was actually
  // captured with (per-row), so we honor the row's currency tag.
  const formatPrice = (amount: number, currency: string) => {
    const c: Currency = currency === "NGN" ? "NGN" : "USD";
    return formatMoney(amount, c);
  };

  const formatDateLabel = (isoStr: string) => {
    const date = new Date(isoStr);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-10">
      <div>
        <h1 className={`text-2xl md:text-3xl font-bold mb-2 ${d ? 'text-white' : 'text-gray-900'}`}>
          Billing history
        </h1>
        <p className={`text-sm ${d ? 'text-gray-400' : 'text-gray-500'}`}>
          Review your organizational plan purchases and transaction history
          across the PICA ecosystem.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Current Plan */}
        <div className={`rounded-xl border p-6 md:p-8 relative overflow-hidden ${
          d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
        }`}>
          {/* Subtle gradient background */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-start justify-between relative z-10">
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${d ? 'text-teal-400' : 'text-teal-600'}`}>
                LAST PURCHASED PLAN
              </p>
              <h2 className={`text-2xl font-bold mb-1 ${d ? 'text-white' : 'text-gray-900'}`}>{latestPlan}</h2>
              <p className={`text-sm mt-2 ${d ? 'text-gray-400' : 'text-gray-600'}`}>
                Status: <span className={`font-medium ${d ? 'text-white' : 'text-gray-900'}`}>Completed & Unlocked</span>. Lifetime access to report dashboards and PDF downloads.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-orange-500 text-white text-[10px] font-bold uppercase tracking-wider">
              ACTIVE
            </span>
          </div>

          <div className="mt-6 flex gap-4 relative z-10">
            <button 
              onClick={() => window.location.href = "/dashboard/reports"}
              className="px-6 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition"
            >
              View Reports
            </button>
            <button 
              onClick={() => window.location.href = "/dashboard/subscription"}
              className={`px-6 py-2.5 rounded-lg border text-sm font-semibold transition ${
                d ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-gray-100 border-gray-300 text-gray-800 hover:bg-gray-200'
              }`}
            >
              Purchase Another Module
            </button>
          </div>
        </div>
      </div>

      {/* Billing History */}
      <div className={`rounded-xl border p-6 md:p-8 space-y-4 ${
        d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <h3 className={`text-base font-bold ${d ? 'text-white' : 'text-gray-900'}`}>Billing History</h3>
        
        {loadingHistory ? (
          <div className="py-10 flex items-center justify-center">
            <Loader className="w-5 h-5 animate-spin text-teal-400" />
          </div>
        ) : history.length === 0 ? (
          <div className={`rounded-xl border p-8 text-center ${
            d ? 'border-white/5 bg-[#0d1117] text-gray-500' : 'border-gray-200 bg-gray-50 text-gray-500'
          }`}>
            No payments records found for this account.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className={`border-b text-[10px] uppercase tracking-wider ${
                    d ? 'border-white/5 text-gray-500' : 'border-gray-200 text-gray-500'
                  }`}>
                    <th className="pb-4 font-bold">INVOICE</th>
                    <th className="pb-4 font-bold">STATUS</th>
                    <th className="pb-4 font-bold">DATE</th>
                    <th className="pb-4 font-bold">AMOUNT</th>
                  </tr>
                </thead>
                <tbody className={d ? "text-gray-300" : "text-gray-700"}>
                  {history.map((payment) => {
                    const statusVal = payment.status;
                    let statusLabel = statusVal;
                    let dotColor = "bg-gray-400";
                    if (statusVal === "SUCCESS") {
                      statusLabel = "Paid";
                      dotColor = "bg-emerald-400";
                    } else if (statusVal === "FAILED") {
                      statusLabel = "Failed";
                      dotColor = "bg-rose-400";
                    } else if (statusVal === "PENDING") {
                      statusLabel = "Pending";
                      dotColor = "bg-amber-400";
                    }

                    return (
                      <tr key={payment.id} className={`border-b last:border-b-0 ${d ? 'border-white/5' : 'border-gray-100'}`}>
                        <td className={`py-4 font-mono text-xs uppercase ${d ? 'text-white' : 'text-gray-900'}`}>
                          {payment.reference.substring(0, 12)}
                        </td>
                        <td className="py-4">
                          <span className={`flex items-center gap-1.5 text-xs ${d ? 'text-white' : 'text-gray-900'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} /> 
                            {statusLabel}
                          </span>
                        </td>
                        <td className={`py-4 text-xs ${d ? 'text-gray-400' : 'text-gray-500'}`}>
                          {formatDateLabel(payment.createdAt)}
                        </td>
                        <td className={`py-4 font-medium text-xs ${d ? 'text-white' : 'text-gray-900'}`}>
                          {formatPrice(payment.amount, payment.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className={`flex items-center justify-between pt-4 border-t text-xs ${
                d ? 'border-white/5 text-gray-400' : 'border-gray-200 text-gray-600'
              }`}>
                <span>
                  Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalItems} total payments)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchBillingHistory(page - 1)}
                    disabled={page === 1}
                    className={`p-2 rounded-lg border transition disabled:opacity-30 disabled:cursor-not-allowed ${
                      d ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => fetchBillingHistory(page + 1)}
                    disabled={page === totalPages}
                    className={`p-2 rounded-lg border transition disabled:opacity-30 disabled:cursor-not-allowed ${
                      d ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// SUBSCRIPTION MANAGE VIEW — lifted verbatim from /dashboard/plans
// ─────────────────────────────────────────────────────────────────────────
// The same JSX shape that used to live as ManageView under /dashboard/plans.
// Lives here now so the plans page can stay a pure picker. The cancel modal
// is local to this sub-tab — no shared cross-page modal state.

function SubscriptionManageView() {
  const { dark } = useTheme();
  const d = dark;
  const [sub, setSub] = useState<MySubscriptionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const refresh = async () => {
    const res = await getMySubscription();
    if (res.data) setSub(res.data.subscription);
  };

  useEffect(() => {
    (async () => {
      await refresh();
      setLoading(false);
    })();
  }, []);

  const handleCancel = async () => {
    setCancelBusy(true);
    setCancelError(null);
    const res = await cancelMySubscription();
    setCancelBusy(false);
    if (res.error || !res.data) {
      setCancelError(res.error?.message ?? "Could not cancel subscription.");
      return;
    }
    setCancelOpen(false);
    await refresh();
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center">
        <Loader className="w-6 h-6 animate-spin text-teal-400" />
      </div>
    );
  }

  if (!sub) {
    return (
      <div className={`rounded-2xl border p-10 text-center ${
        d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <p className={`text-sm mb-5 ${d ? 'text-gray-400' : 'text-gray-600'}`}>
          You don&apos;t have an active subscription yet.
        </p>
        <Link
          href="/dashboard/plans"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition"
        >
          See plans <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const status = SUBSCRIPTION_STATUS_COPY[sub.status] ?? {
    label: sub.status,
    tone: d ? "bg-gray-500/15 text-gray-300" : "bg-gray-100 text-gray-700",
  };
  // Subscriptions are billed in the wire currency the user signed up with —
  // surface that exact currency on the management view rather than re-running
  // the resolver, so refund/billing amounts always match what we actually
  // captured.
  const wireCurrency: Currency = sub.currency === "NGN" ? "NGN" : "USD";
  // Plan prices live in USD; the Billing card needs the converted figure when
  // the user is billed in NGN. Without this conversion the card showed
  // "₦{priceUsd}" — the right symbol with the wrong number. The BE includes
  // usdToNgn on the payload so we don't need a second fetch for the rate.
  // Annual subscribers see the discounted yearly figure (priceUsdAnnual).
  const stickerUsd =
    sub.billingInterval === "ANNUAL" ? sub.plan.priceUsdAnnual : sub.plan.priceUsd;
  const billedPrice = wireCurrency === "NGN" ? stickerUsd * sub.usdToNgn : stickerUsd;
  const cadenceLabel = sub.billingInterval === "ANNUAL" ? "billed annually" : "billed monthly";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-orange-400 mb-2">
            Your subscription
          </p>
          <h1 className={`text-2xl md:text-3xl font-extrabold leading-tight ${d ? 'text-white' : 'text-gray-900'}`}>
            {sub.plan.name}
          </h1>
        </div>
        <span
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest ${status.tone}`}
        >
          {status.label}
        </span>
      </div>

      {cancelError && (
        <div className={`rounded-xl border p-4 text-sm ${d ? 'bg-red-500/10 border-red-500/30 text-red-300' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {cancelError}
        </div>
      )}

      {sub.cancelAtPeriodEnd && (
        <div className={`rounded-xl border p-4 text-sm flex items-start gap-3 ${
          d ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
        }`}>
          <Calendar className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>
            Your subscription is set to end on{" "}
            <span className="font-bold">
              {formatSubscriptionDate(sub.currentPeriodEnd)}
            </span>
            . You&apos;ll keep your remaining quota until then. After that
            you&apos;ll be on pay-per-use unless you resubscribe.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`lg:col-span-2 border rounded-2xl p-6 ${
          d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
            Quota usage this period
          </p>
          <div className="space-y-5">
            <QuotaMeter
              label={`${getPhaseLabel("PHASE2A")}s`}
              used={sub.usage.phase2aUsed}
              total={sub.plan.phase2aPerMonth}
            />
            <QuotaMeter
              label={`${getPhaseLabel("PHASE2B")} Modules`}
              used={sub.usage.phase2bUsed}
              total={sub.plan.phase2bPerMonth}
            />
            <QuotaMeter
              label="Expert consultations"
              used={sub.usage.consultationsUsed}
              total={sub.plan.consultationsPerMonth}
            />
          </div>
          <p className={`text-xs mt-6 leading-relaxed ${d ? 'text-gray-500' : 'text-gray-500'}`}>
            Quotas reset at the start of every billing period. Unused tests
            don&apos;t roll over. When a quota is exhausted, the matching test
            falls back to pay-per-use automatically.
          </p>
        </div>

        <div className={`border rounded-2xl p-6 ${
          d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
            Billing
          </p>
          <p className={`text-2xl font-extrabold mb-1 ${d ? 'text-white' : 'text-gray-900'}`}>
            {formatMoney(billedPrice, wireCurrency)}
          </p>
          <p className={`text-xs mb-5 ${d ? 'text-gray-500' : 'text-gray-500'}`}>{cadenceLabel}</p>

          <div className={`border-t pt-4 space-y-2 text-sm ${d ? 'border-white/5' : 'border-gray-100'}`}>
            <div className="flex justify-between gap-3">
              <span className={d ? 'text-gray-500' : 'text-gray-500'}>Period started</span>
              <span className={`font-medium ${d ? 'text-white' : 'text-gray-900'}`}>
                {formatSubscriptionDate(sub.currentPeriodStart)}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className={d ? 'text-gray-500' : 'text-gray-500'}>Next renewal</span>
              <span className={`font-medium ${d ? 'text-white' : 'text-gray-900'}`}>
                {sub.cancelAtPeriodEnd
                  ? "—"
                  : formatSubscriptionDate(sub.currentPeriodEnd)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className={`border rounded-2xl p-6 ${
        d ? 'bg-[#111827] border-white/5' : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
          Card on file
        </p>
        {sub.card ? (
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0 ${
              d ? 'bg-orange-500/10 border-orange-500/30' : 'bg-orange-50 border-orange-200'
            }`}>
              <CreditCard className="w-5 h-5 text-orange-400" />
            </div>
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${d ? 'text-white' : 'text-gray-900'}`}>
                {sub.card.brand ? `${sub.card.brand} ` : ""}
                <span className="font-mono tracking-wider">
                  •••• {sub.card.last4}
                </span>
              </p>
              <p className={`text-xs mt-0.5 ${d ? 'text-gray-500' : 'text-gray-500'}`}>
                {sub.card.bank ? `${sub.card.bank} · ` : ""}
                {sub.card.expMonth && sub.card.expYear
                  ? `Expires ${sub.card.expMonth}/${sub.card.expYear.slice(-2)}`
                  : "Expiry unknown"}
              </p>
            </div>
          </div>
        ) : (
          <p className={`text-sm ${d ? 'text-gray-500' : 'text-gray-500'}`}>
            Card details will appear here after your first successful payment.
          </p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href="/dashboard/plans"
          className={`flex-1 py-3 rounded-xl text-sm font-semibold border transition flex items-center justify-center gap-2 ${
            d ? 'border-white/10 text-white hover:bg-white/5' : 'border-gray-300 text-gray-800 hover:bg-gray-100'
          }`}
        >
          View plans <ArrowRight className="w-4 h-4" />
        </Link>
        {!sub.cancelAtPeriodEnd && sub.status === "ACTIVE" && (
          <button
            onClick={() => setCancelOpen(true)}
            className={`flex-1 py-3 rounded-xl text-sm font-semibold border transition flex items-center justify-center gap-2 ${
              d ? 'border-rose-500/30 text-rose-300 hover:bg-rose-500/10' : 'border-rose-300 text-rose-600 hover:bg-rose-50'
            }`}
          >
            <XCircle className="w-4 h-4" />
            Cancel subscription
          </button>
        )}
      </div>

      {cancelOpen && (
        <CancelConfirmModal
          periodEnd={sub.currentPeriodEnd}
          busy={cancelBusy}
          onConfirm={handleCancel}
          onClose={() => setCancelOpen(false)}
        />
      )}
    </div>
  );
}

function QuotaMeter({
  label,
  used,
  total,
}: {
  label: string;
  used: number;
  total: number;
}) {
  const { dark } = useTheme();
  const d = dark;
  const ratio = total > 0 ? Math.min(used / total, 1) : 0;
  const remaining = Math.max(total - used, 0);
  const exhausted = remaining === 0 && total > 0;
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2 gap-3">
        <span className={`text-sm font-medium ${d ? 'text-white' : 'text-gray-900'}`}>{label}</span>
        <span
          className={`text-xs font-mono ${
            exhausted ? (d ? "text-rose-300" : "text-rose-600") : (d ? "text-gray-400" : "text-gray-500")
          }`}
        >
          {used} / {total}
          {exhausted && " · falls back to pay-per-use"}
        </span>
      </div>
      <div className={`h-2 rounded-full overflow-hidden ${d ? 'bg-white/5' : 'bg-gray-200'}`}>
        <div
          className={`h-full rounded-full transition-all ${
            exhausted
              ? "bg-rose-500"
              : ratio > 0.75
                ? "bg-amber-500"
                : "bg-emerald-500"
          }`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}

function CancelConfirmModal({
  periodEnd,
  busy,
  onConfirm,
  onClose,
}: {
  periodEnd: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { dark } = useTheme();
  const d = dark;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
          d ? 'bg-[#111827] border-white/10' : 'bg-white border-gray-200'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-12 h-12 rounded-full border flex items-center justify-center mb-4 ${
          d ? 'bg-rose-500/10 border-rose-500/30' : 'bg-rose-50 border-rose-200'
        }`}>
          <XCircle className={`w-5 h-5 ${d ? 'text-rose-400' : 'text-rose-600'}`} />
        </div>
        <h2 className={`text-xl font-bold mb-2 ${d ? 'text-white' : 'text-gray-900'}`}>
          Cancel subscription?
        </h2>
        <p className={`text-sm mb-5 ${d ? 'text-gray-400' : 'text-gray-600'}`}>
          You&apos;ll keep your remaining quota and continue with full access
          until{" "}
          <span className={`font-semibold ${d ? 'text-white' : 'text-gray-900'}`}>
            {formatSubscriptionDate(periodEnd)}
          </span>
          . After that, you&apos;ll be on pay-per-use. You can resubscribe any
          time.
        </p>

        <div className={`rounded-xl border p-3 text-xs flex items-start gap-2 mb-5 ${
          d ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
        }`}>
          <Sparkles className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>
            Unused tests do not roll over — they expire when the period ends.
          </span>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={busy}
            className={`flex-1 py-3 rounded-xl text-sm font-semibold border transition disabled:opacity-60 ${
              d ? 'border-white/10 text-white hover:bg-white/5' : 'border-gray-200 text-gray-700 hover:bg-gray-100'
            }`}
          >
            Keep subscription
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 py-3 rounded-xl text-sm font-semibold bg-rose-500 hover:bg-rose-600 text-white transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {busy && <Loader className="w-4 h-4 animate-spin" />}
            Confirm cancel
          </button>
        </div>
      </div>
    </div>
  );
}
