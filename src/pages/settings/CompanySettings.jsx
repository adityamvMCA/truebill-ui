import {
  useCallback,
  useEffect,
  useState,
} from "react";

import toast from "react-hot-toast";

import {
  Building2,
  CheckCircle2,
  Palette,
  RefreshCw,
  Save,
  GitBranch,
  MapPin,
  Plus,
  Crown,
  Phone,
  Mail,
  FileText,
  Upload,
  Image as ImageIcon,
  Landmark,
  QrCode,
  CreditCard,
  Trash2,
  Keyboard,
  RotateCcw,
  X,
} from "lucide-react";

import Input from "../../components/common/Form/Input";
import Select from "../../components/common/Form/Select";
import Textarea from "../../components/common/Form/Textarea";
import Button from "../../components/common/Form/Button";

import api from "../../services/api";
import businessApi from "../../services/modules/businessApi";
import { paymentReminderApi } from "../../services/modules/enterpriseApi";
import AddBranchModal from "../../components/common/BusinessModals/AddBranchModal";
import AddBusinessModal from "../../components/common/BusinessModals/AddBusinessModal";
import { UpgradeAdModal } from "../../components/common/UpgradeAdBanner/UpgradeAdBanner";

import { QRCodeSVG } from "qrcode.react";
import { upiLink } from "../../invoice-templates/utils";
import {
  getCurrentTenantContext,
} from "../../utils/tenantContext";
import {
  SHORTCUT_PAGES,
  DEFAULT_SHORTCUT_PRESETS,
  recordShortcutFromEvent,
  normalizeShortcutCombo,
} from "../../utils/pageShortcuts";

const THEME_OPTIONS = [
  {
    value: "blue",
    label: "Ocean Blue",
  },
  {
    value: "green",
    label: "Emerald",
  },
  {
    value: "purple",
    label: "Purple",
  },
  {
    value: "orange",
    label: "Orange",
  },
  {
    value: "red",
    label: "Red",
  },
  {
    value: "teal",
    label: "Teal",
  },
  {
    value: "indigo",
    label: "Indigo",
  },
  {
    value: "pink",
    label: "Pink",
  },
  {
    value: "cyan",
    label: "Cyan",
  },
  {
    value: "slate",
    label: "Slate",
  },
];

const BUSINESS_TYPE_OPTIONS = [
  {
    value: "Trader",
    label: "Trader",
  },
  {
    value: "Distributor",
    label: "Distributor",
  },
  {
    value: "Wholesaler",
    label: "Wholesaler",
  },
  {
    value: "Retailer",
    label: "Retailer",
  },
  {
    value: "Manufacturer",
    label: "Manufacturer",
  },
  {
    value: "Service Provider",
    label: "Service Provider",
  },
];

const initialForm = {
  businessName: "",
  businessType: "Trader",
  email: "",
  phone: "",
  gstNo: "",
  panNo: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  logo: "",
  signature: "",
  signatureRequired: true,
  tagline: "",
  upi: "",
  bankName: "",
  accountNo: "",
  ifsc: "",
  branch: "",
  defaultCurrency: "INR",
  loyaltyEnabled: false,
  pointsPer100Rupees: "1",
  rupeesPerPoint: "1",
  minRedeemPoints: "10",
  maxRedeemPercent: "25",
  razorpayEnabled: false,
  razorpayKeyId: "",
  razorpayKeySecret: "",
  razorpayWebhookSecret: "",
  razorpayLedgerId: "",
  hasRazorpayKeySecret: false,
  hasRazorpayWebhookSecret: false,
};

const EMAIL_REGEX =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PHONE_REGEX =
  /^[6-9]\d{9}$/;

const GST_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const PAN_REGEX =
  /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const PINCODE_REGEX =
  /^[1-9][0-9]{5}$/;

function CompanySettings() {
  const [formData, setFormData] =
    useState(initialForm);

  const [tenant, setTenant] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Branch & Multi-Company management state
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branchLimits, setBranchLimits] = useState(null);
  const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeBannerData, setUpgradeBannerData] = useState(null);

  // Multi-Company list & modal state
  const [myBusinesses, setMyBusinesses] = useState([]);
  const [isAddCompanyOpen, setIsAddCompanyOpen] = useState(false);
  const [bankLedgers, setBankLedgers] = useState([]);
  const [razorpayLoaded, setRazorpayLoaded] = useState(false);
  const [shortcutMap, setShortcutMap] = useState({});
  const [savingShortcuts, setSavingShortcuts] = useState(false);
  const [qrPreviewAmount, setQrPreviewAmount] = useState("100");

  const [theme, setTheme] = useState(
    () =>
      localStorage.getItem("theme") ||
      "blue",
  );

  const applyTheme = (selectedTheme) => {
    document.documentElement.setAttribute(
      "data-theme",
      selectedTheme,
    );

    localStorage.setItem(
      "theme",
      selectedTheme,
    );
  };

  const handleChange = (event) => {
    const {
      name,
      value,
    } = event.target;

    const nextValue = name === "ifsc" ? String(value || "").toUpperCase() : value;
    setFormData((previous) => ({
      ...previous,
      [name]: nextValue,
    }));
  };

  const handleThemeChange = (event) => {
    const selectedTheme =
      event.target.value;

    setTheme(selectedTheme);
    applyTheme(selectedTheme);

    const selectedLabel =
      event.target.selectedOptions?.[0]
        ?.label || "Theme";

    toast.success(
      `${selectedLabel} applied`,
    );
  };

  const loadCompanySettings =
    useCallback(async () => {
      const { tenantId } =
        getCurrentTenantContext();

      if (!tenantId) {
        setTenant(null);
        setFormData(initialForm);
        setLoading(false);

        toast.error(
          "Your account is not linked to a company",
        );

        return;
      }

      setLoading(true);

      try {
        const [response, reminderRes] = await Promise.all([
          api.tenants.getById(tenantId),
          paymentReminderApi.dashboard().catch(() => null),
        ]);

        const result = response?.data;

        if (
          !result?.success ||
          !result?.tenant
        ) {
          throw new Error(
            result?.message ||
              "Unable to load company settings",
          );
        }

        const loadedTenant =
          result.tenant;

        const reminderData = reminderRes?.data || null;
        const rzCfg = reminderData?.config?.razorpay || {};
        if (reminderData) {
          setBankLedgers(reminderData.bankLedgers || []);
          setRazorpayLoaded(true);
        } else {
          setRazorpayLoaded(false);
        }

        setTenant(loadedTenant);

        const nextShortcuts = {};
        if (Array.isArray(loadedTenant.pageShortcuts)) {
          for (const entry of loadedTenant.pageShortcuts) {
            if (entry?.route && entry?.shortcut) {
              nextShortcuts[entry.route] = normalizeShortcutCombo(entry.shortcut) || entry.shortcut;
            }
          }
        }
        setShortcutMap(nextShortcuts);

        setFormData({
          businessName:
            loadedTenant.businessName || "",
          businessType:
            loadedTenant.businessType ||
            "Trader",
          email: loadedTenant.email || "",
          phone: loadedTenant.phone || "",
          gstNo: loadedTenant.gstNo || "",
          panNo: loadedTenant.panNo || "",
          address:
            loadedTenant.address || "",
          city: loadedTenant.city || "",
          state: loadedTenant.state || "",
          pincode:
            loadedTenant.pincode || "",
          logo: loadedTenant.logo || loadedTenant.logoUrl || "",
          signature: loadedTenant.signature || "",
          signatureRequired: loadedTenant.signatureRequired !== false,
          tagline: loadedTenant.tagline || "",
          upi: loadedTenant.upi || loadedTenant.upiId || loadedTenant.bank?.upi || "",
          bankName: loadedTenant.bank?.name || loadedTenant.bankDetails?.bankName || "",
          accountNo: loadedTenant.bank?.accountNo || loadedTenant.bankDetails?.accountNumber || "",
          ifsc: loadedTenant.bank?.ifsc || loadedTenant.bankDetails?.ifscCode || "",
          branch: loadedTenant.bank?.branch || loadedTenant.bankDetails?.branch || "",
          defaultCurrency: loadedTenant.defaultCurrency || "INR",
          loyaltyEnabled: Boolean(loadedTenant.loyaltySettings?.enabled),
          pointsPer100Rupees: String(loadedTenant.loyaltySettings?.pointsPer100Rupees ?? 1),
          rupeesPerPoint: String(loadedTenant.loyaltySettings?.rupeesPerPoint ?? 1),
          minRedeemPoints: String(loadedTenant.loyaltySettings?.minRedeemPoints ?? 10),
          maxRedeemPercent: String(loadedTenant.loyaltySettings?.maxRedeemPercent ?? 25),
          razorpayEnabled: Boolean(
            rzCfg.enabled ?? loadedTenant.razorpaySettings?.enabled,
          ),
          razorpayKeyId: rzCfg.keyId || "",
          razorpayKeySecret: "",
          razorpayWebhookSecret: "",
          razorpayLedgerId: rzCfg.defaultReceiptLedgerId || "",
          hasRazorpayKeySecret: Boolean(rzCfg.hasKeySecret),
          hasRazorpayWebhookSecret: Boolean(rzCfg.hasWebhookSecret),
        });
      } catch (error) {
        console.error(
          "Load company settings error:",
          error,
        );

        setTenant(null);

        toast.error(
          error?.response?.data?.message ||
            error?.message ||
            "Unable to load company settings",
        );
      } finally {
        setLoading(false);
      }
    }, []);

  const fetchBranches = useCallback(async () => {
    setBranchesLoading(true);
    try {
      const [branchRes, bizRes] = await Promise.allSettled([
        businessApi.getBranches(),
        businessApi.getMyBusinesses(),
      ]);

      if (branchRes.status === "fulfilled" && branchRes.value.data?.success) {
        setBranches(branchRes.value.data.branches || []);
      }
      if (bizRes.status === "fulfilled" && bizRes.value.data?.success) {
        setBranchLimits(bizRes.value.data.planLimits || null);
        setMyBusinesses(bizRes.value.data.businesses || []);
      }
    } catch (err) {
      console.error("Error loading branches/companies:", err);
    } finally {
      setBranchesLoading(false);
    }
  }, []);

  const handleAddCompanyClick = () => {
    const currentPlan = (branchLimits?.plan || tenant?.subscriptionPlan || "basic").toLowerCase();

    // Premium: unlimited companies
    if (currentPlan === "premium") {
      setIsAddCompanyOpen(true);
      return;
    }

    // Standard: allows up to 3 companies
    if (currentPlan === "standard" && myBusinesses.length < 3) {
      setIsAddCompanyOpen(true);
      return;
    }

    // Basic / Trial (or limit reached): Show MyBillBook-style Upgrade Ad Modal!
    setIsUpgradeModalOpen(true);
  };

  const handleSwitchCompany = async (targetId, name) => {
    if (targetId === tenant?._id) return;
    try {
      const res = await businessApi.switchBusiness(targetId);
      if (res.data?.success && res.data.token) {
        localStorage.setItem("token", res.data.token);
        if (res.data.tenant) {
          localStorage.setItem("tenant", JSON.stringify(res.data.tenant));
        }
        if (res.data.user) {
          localStorage.setItem("user", JSON.stringify(res.data.user));
        }
      }
      sessionStorage.setItem("selectedTenantId", targetId);
      sessionStorage.setItem("selectedTenant", JSON.stringify({ _id: targetId, businessName: name }));
      localStorage.setItem("selectedTenantId", targetId);
      window.dispatchEvent(new Event("tenantChanged"));
      window.dispatchEvent(new Event("userChanged"));
      toast.success(`Switched to ${name}`);
      window.location.reload();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to switch company");
    }
  };

  const handleAddBranchClick = () => {
    const currentPlan = (branchLimits?.plan || tenant?.subscriptionPlan || "basic").toLowerCase();

    // 1. Premium subscription has UNLIMITED branches: Never block, never show upgrade banner
    if (currentPlan === "premium") {
      setIsAddBranchOpen(true);
      return;
    }

    // 2. Standard subscription allows up to 5 branches
    if (currentPlan === "standard") {
      if (branches.length < 5) {
        setIsAddBranchOpen(true);
        return;
      }
    }

    // 3. Basic / Trial (or limit reached): Show in-app Upgrade Ad Modal on the page
    // (Stays on Company Settings page without navigating away until user clicks Upgrade to Pro)
    setUpgradeBannerData({
      badge: "PRO FEATURE",
      title: "Unlock Multiple Branches & Locations",
      subtitle: `Your current ${currentPlan.toUpperCase()} plan allows ${currentPlan === "standard" ? 5 : 1} branch. Upgrade to TrueBill Standard or Premium to add multiple showrooms and warehouses!`,
      highlights: [
        "Create unlimited branches and warehouses",
        "Dedicated branch codes, GSTINs and invoices",
        "Branch-wise inventory and sales tracking",
        "Seamless 1-click branch switching",
      ],
      plans: [
        { name: "Standard", price: "₹4,999/yr", features: "Up to 5 Branches" },
        { name: "Premium", price: "₹8,999/yr", features: "Unlimited Branches" },
      ],
      actionText: "Upgrade to Pro",
      actionUrl: "/billing/renew",
    });
    setIsUpgradeModalOpen(true);
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    loadCompanySettings();
    fetchBranches();
  }, [loadCompanySettings, fetchBranches]);

  const validateForm = () => {
    const normalizedEmail = formData.email
      .trim()
      .toLowerCase();

    const normalizedPhone = formData.phone
      .replace(/\D/g, "")
      .slice(-10);

    const normalizedGst = formData.gstNo
      .trim()
      .toUpperCase();

    const normalizedPan = formData.panNo
      .trim()
      .toUpperCase();

    const normalizedPincode =
      formData.pincode.trim();

    if (!formData.businessName.trim()) {
      toast.error(
        "Please enter business name",
      );

      return false;
    }

    if (
      normalizedEmail &&
      !EMAIL_REGEX.test(normalizedEmail)
    ) {
      toast.error(
        "Please enter a valid business email",
      );

      return false;
    }

    if (
      normalizedPhone &&
      !PHONE_REGEX.test(normalizedPhone)
    ) {
      toast.error(
        "Please enter a valid phone number",
      );

      return false;
    }

    if (
      normalizedGst &&
      !GST_REGEX.test(normalizedGst)
    ) {
      toast.error(
        "Please enter a valid GST number",
      );

      return false;
    }

    if (
      normalizedPan &&
      !PAN_REGEX.test(normalizedPan)
    ) {
      toast.error(
        "Please enter a valid PAN number",
      );

      return false;
    }

    if (
      normalizedPincode &&
      !PINCODE_REGEX.test(
        normalizedPincode,
      )
    ) {
      toast.error(
        "Please enter a valid pincode",
      );

      return false;
    }

    const normalizedUpi = String(formData.upi || "").trim();
    if (normalizedUpi && !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(normalizedUpi)) {
      toast.error(
        "Please enter a valid UPI ID / VPA (e.g. businessname@upi)",
      );

      return false;
    }

    return true;
  };

  const compressImage = (file, maxWidth = 500, maxHeight = 500, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      if (file.type === "image/svg+xml") {
        if (file.size > 500 * 1024) {
          reject(new Error("SVG file size should be less than 500KB"));
          return;
        }
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const img = new Image();
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const mimeType = file.type === "image/png" ? "image/png" : "image/jpeg";
        const compressedDataUrl = canvas.toDataURL(mimeType, quality);
        resolve(compressedDataUrl);
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      return toast.error("Please select an image file (PNG, JPG, SVG, WebP)");
    }

    if (file.size > 5 * 1024 * 1024) {
      return toast.error("Logo image size should be less than 5MB");
    }

    try {
      const base64Data = await compressImage(file, 400, 400, 0.8);
      if (base64Data) {
        setFormData((prev) => ({ ...prev, logo: base64Data }));
        toast.success("Logo uploaded successfully");
      }
    } catch (err) {
      console.error("Logo optimization error:", err);
      toast.error(err?.message || "Failed to process logo image");
    }
  };

  const handleRemoveLogo = () => {
    setFormData((prev) => ({ ...prev, logo: "" }));
  };

  const handleSignatureFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      return toast.error("Please select an image file (PNG, JPG, SVG, WebP)");
    }

    if (file.size > 5 * 1024 * 1024) {
      return toast.error("Signature image size should be less than 5MB");
    }

    try {
      const base64Data = await compressImage(file, 420, 160, 0.85);
      if (base64Data) {
        setFormData((prev) => ({ ...prev, signature: base64Data, signatureRequired: true }));
        toast.success("Signature uploaded successfully");
      }
    } catch (err) {
      console.error("Signature optimization error:", err);
      toast.error(err?.message || "Failed to process signature image");
    }
  };

  const handleRemoveSignature = () => {
    setFormData((prev) => ({ ...prev, signature: "" }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const { tenantId } =
      getCurrentTenantContext();

    if (!tenantId) {
      toast.error(
        "Your account is not linked to a company",
      );

      return;
    }

    if (!validateForm()) {
      return;
    }

    setSaving(true);

    try {
      const existingLogo = tenant?.logo || tenant?.logoUrl || "";
      const currentLogo = formData.logo || "";
      const isLogoChanged = currentLogo !== existingLogo;

      const existingSignature = tenant?.signature || "";
      const currentSignature = formData.signature || "";
      const isSignatureChanged = currentSignature !== existingSignature;

      const payload = {
        businessName:
          formData.businessName.trim(),
        businessType:
          formData.businessType,
        email: formData.email
          .trim()
          .toLowerCase(),
        phone: formData.phone
          .replace(/\D/g, "")
          .slice(-10),
        gstNo: formData.gstNo
          .trim()
          .toUpperCase(),
        panNo: formData.panNo
          .trim()
          .toUpperCase(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
        tagline: formData.tagline?.trim() || "",
        upi: formData.upi?.trim() || "",
        bank: {
          name: formData.bankName?.trim() || "",
          accountNo: formData.accountNo?.trim() || "",
          ifsc: formData.ifsc?.trim().toUpperCase() || "",
          branch: formData.branch?.trim() || "",
        },
        defaultCurrency: formData.defaultCurrency || "INR",
        signatureRequired: Boolean(formData.signatureRequired),
        loyaltySettings: {
          enabled: Boolean(formData.loyaltyEnabled),
          pointsPer100Rupees: Number(formData.pointsPer100Rupees ?? 1),
          rupeesPerPoint: Number(formData.rupeesPerPoint ?? 1),
          minRedeemPoints: Number(formData.minRedeemPoints ?? 10),
          maxRedeemPercent: Number(formData.maxRedeemPercent ?? 25),
        },
        razorpaySettings: {
          enabled: Boolean(formData.razorpayEnabled),
        },
        pageShortcuts: SHORTCUT_PAGES.filter((p) => shortcutMap[p.route]).map((p) => ({
          route: p.route,
          shortcut: shortcutMap[p.route],
          label: p.label,
        })),
      };

      // Only send logo / signature if actually changed to avoid huge payloads (HTTP 413)
      if (isLogoChanged) {
        payload.logo = currentLogo.trim();
      }
      if (isSignatureChanged) {
        payload.signature = currentSignature.trim();
      }

      const response =
        await api.tenants.update(
          tenantId,
          payload,
        );

      const result = response?.data;

      if (!result?.success) {
        throw new Error(
          result?.message ||
            "Failed to update company settings",
        );
      }

      if (razorpayLoaded || formData.razorpayEnabled || formData.razorpayKeyId || formData.razorpayKeySecret) {
        try {
          await paymentReminderApi.saveConfig({
            razorpay: {
              enabled: Boolean(formData.razorpayEnabled),
              keyId: formData.razorpayKeyId?.trim() || "",
              defaultReceiptLedgerId: formData.razorpayLedgerId || null,
              ...(formData.razorpayKeySecret?.trim()
                ? { keySecret: formData.razorpayKeySecret.trim() }
                : {}),
              ...(formData.razorpayWebhookSecret?.trim()
                ? { webhookSecret: formData.razorpayWebhookSecret.trim() }
                : {}),
            },
          });
          setFormData((prev) => ({
            ...prev,
            hasRazorpayKeySecret: prev.hasRazorpayKeySecret || Boolean(prev.razorpayKeySecret?.trim()),
            hasRazorpayWebhookSecret: prev.hasRazorpayWebhookSecret || Boolean(prev.razorpayWebhookSecret?.trim()),
            razorpayKeySecret: "",
            razorpayWebhookSecret: "",
          }));
        } catch (rzErr) {
          if (formData.razorpayEnabled) {
            throw rzErr;
          }
        }
      }

      const updatedTenant =
        result.tenant || {
          ...tenant,
          ...payload,
          logo: currentLogo,
          signature: currentSignature,
          signatureRequired: Boolean(formData.signatureRequired),
        };

      setTenant(updatedTenant);

      try {
        localStorage.setItem("tenant", JSON.stringify(updatedTenant));
        sessionStorage.setItem("selectedTenant", JSON.stringify(updatedTenant));
        const rawUser = localStorage.getItem("user");
        if (rawUser) {
          const parsedUser = JSON.parse(rawUser);
          if (parsedUser && typeof parsedUser === "object") {
            parsedUser.tenant = {
              ...(parsedUser.tenant || {}),
              pageShortcuts: updatedTenant.pageShortcuts || [],
              signature: updatedTenant.signature || "",
              signatureRequired: updatedTenant.signatureRequired !== false,
            };
            localStorage.setItem("user", JSON.stringify(parsedUser));
          }
        }
        window.dispatchEvent(new Event("tenantUpdated"));
        window.dispatchEvent(new Event("storage"));
      } catch (storageErr) {
        console.warn("Storage sync error:", storageErr);
      }

      toast.success(
        "Company settings updated successfully",
      );
    } catch (error) {
      console.error(
        "Update company settings error:",
        error,
      );

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to update company settings",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="company-settings-page">
      <div className="company-settings-header">
        <div className="page-title-row">
          <div className="page-title-icon">
            <Building2 size={22} />
          </div>

          <div>
            <h1>Company Settings</h1>

            <p>
              Manage your business profile
              and application appearance
            </p>
          </div>
        </div>

        <div className="company-settings-header-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={loadCompanySettings}
            disabled={loading || saving}
          >
            <RefreshCw
              size={16}
              className={
                loading
                  ? "spin-icon"
                  : ""
              }
            />

            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="company-settings-loading">
          <RefreshCw
            size={24}
            className="spin-icon"
          />

          <span>
            Loading company settings...
          </span>
        </div>
      ) : (
        <div className="company-settings-content">
          {/* My Companies & Sub-Companies Card */}
          <div className="settings-card">
            <div
              className="settings-card-header"
              style={{
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div
                  className="settings-card-icon"
                  style={{ background: "#ede9fe", color: "#6d28d9" }}
                >
                  <Building2 size={18} />
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <h2>My Companies ({myBusinesses.length})</h2>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        padding: "2px 8px",
                        borderRadius: 12,
                        background: "#ede9fe",
                        color: "#6d28d9",
                        fontWeight: 700,
                      }}
                    >
                      {branchLimits?.plan?.toUpperCase() || "PLAN"}
                    </span>
                  </div>
                  <p>
                    Manage all your business entities and sub-companies under your account with separate books
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {branchLimits && (
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: "#64748b",
                      fontWeight: 500,
                    }}
                  >
                    Limit:{" "}
                    {branchLimits.businesses === null
                      ? "Unlimited"
                      : `${myBusinesses.length} / ${branchLimits.businesses}`}
                  </span>
                )}
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleAddCompanyClick}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    fontSize: "0.875rem",
                    background: "#00ab55",
                    borderColor: "#00ab55",
                  }}
                >
                  <Plus size={15} />
                  Add Company
                </Button>
              </div>
            </div>

            {myBusinesses.length > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 12,
                  marginTop: 8,
                }}
              >
                {myBusinesses.map((b) => {
                  const isCurrent = String(b.id || b._id) === String(tenant?._id);
                  return (
                    <div
                      key={b.id || b._id}
                      style={{
                        border: isCurrent ? "1.5px solid #6d28d9" : "1px solid #e2e8f0",
                        background: isCurrent ? "#fbfbfe" : "#ffffff",
                        borderRadius: 10,
                        padding: "14px 16px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f172a" }}>
                              {b.businessName}
                            </span>
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: 2 }}>
                            Code: {b.clientCode} {b.businessType ? `· ${b.businessType}` : ""}
                          </div>
                        </div>

                        {isCurrent ? (
                          <span
                            style={{
                              fontSize: "0.7rem",
                              background: "#ede9fe",
                              color: "#6d28d9",
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: 12,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <CheckCircle2 size={11} />
                            Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSwitchCompany(b.id || b._id, b.businessName)}
                            style={{
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              padding: "4px 9px",
                              borderRadius: 6,
                              background: "#f1f5f9",
                              color: "#334155",
                              border: "1px solid #cbd5e1",
                              cursor: "pointer",
                            }}
                          >
                            Switch to this
                          </button>
                        )}
                      </div>

                      {b.gstNo && (
                        <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                          GST: <strong>{b.gstNo}</strong>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="settings-card">
              <div className="settings-card-header">
                <div className="settings-card-icon">
                  <Building2 size={18} />
                </div>

                <div>
                  <h2>
                    Business Information & Logo
                  </h2>

                  <p>
                    Update your organization details and invoice branding
                  </p>
                </div>
              </div>

              <div className="settings-form-grid">
                {/* Logo Upload Section */}
                <div
                  className="settings-form-full"
                  style={{
                    padding: "16px",
                    borderRadius: "10px",
                    background: "#f8fafc",
                    border: "1px dashed #cbd5e1",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "16px",
                    marginBottom: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div
                      style={{
                        width: "80px",
                        height: "80px",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        background: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        flexShrink: 0,
                        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
                      }}
                    >
                      {formData.logo ? (
                        <img
                          src={formData.logo}
                          alt="Company Logo"
                          style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                        />
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            color: "#94a3b8",
                          }}
                        >
                          <ImageIcon size={28} />
                          <span style={{ fontSize: "0.68rem", marginTop: "4px", fontWeight: 500 }}>
                            No Logo
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: "0.95rem",
                          color: "#0f172a",
                          marginBottom: "4px",
                        }}
                      >
                        Company Logo
                      </div>
                      <div
                        style={{
                          fontSize: "0.8rem",
                          color: "#64748b",
                          maxWidth: "360px",
                          lineHeight: "1.3",
                        }}
                      >
                        Upload your business logo. It will automatically show up across all sales invoices, estimates, thermal receipts, and delivery notes.
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 14px",
                        borderRadius: "6px",
                        background: "#3b82f6",
                        color: "#ffffff",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        transition: "all 0.2s",
                      }}
                    >
                      <Upload size={14} />
                      {formData.logo ? "Change Logo" : "Upload Logo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleLogoFileChange}
                        style={{ display: "none" }}
                      />
                    </label>

                    {formData.logo && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          background: "#fee2e2",
                          color: "#ef4444",
                          border: "1px solid #fecaca",
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Trash2 size={14} />
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {/* Authorised Signature Upload & Print Toggle */}
                <div
                  className="settings-form-full"
                  style={{
                    padding: "16px",
                    borderRadius: "10px",
                    background: formData.signatureRequired ? "#f8fafc" : "#fff7ed",
                    border: `1px dashed ${formData.signatureRequired ? "#cbd5e1" : "#fdba74"}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    marginBottom: "8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "16px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                      <div
                        style={{
                          width: "150px",
                          height: "68px",
                          borderRadius: "8px",
                          border: "1px solid #e2e8f0",
                          background: "#ffffff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                          flexShrink: 0,
                          padding: "6px",
                          opacity: formData.signatureRequired ? 1 : 0.45,
                        }}
                      >
                        {formData.signature ? (
                          <img
                            src={formData.signature}
                            alt="Authorised Signature"
                            style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                          />
                        ) : (
                          <span style={{ fontSize: "0.72rem", color: "#94a3b8", fontWeight: 500, textAlign: "center" }}>
                            No Signature
                          </span>
                        )}
                      </div>
                      <div>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: "0.95rem",
                            color: "#0f172a",
                            marginBottom: "4px",
                          }}
                        >
                          Authorised Signature (For Print & PDF)
                        </div>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            color: "#64748b",
                            maxWidth: "400px",
                            lineHeight: "1.35",
                          }}
                        >
                          Upload a transparent PNG or clean photo of your authorised signature/stamp to show above "Authorised signatory" on printed bills, quotations, orders, and receipts.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 14px",
                          borderRadius: "6px",
                          background: "#0f172a",
                          color: "#ffffff",
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Upload size={14} />
                        {formData.signature ? "Change Signature" : "Upload Signature"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleSignatureFileChange}
                          style={{ display: "none" }}
                        />
                      </label>

                      {formData.signature && (
                        <button
                          type="button"
                          onClick={handleRemoveSignature}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 12px",
                            borderRadius: "6px",
                            background: "#fee2e2",
                            color: "#ef4444",
                            border: "1px solid #fecaca",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      paddingTop: "10px",
                      borderTop: "1px solid #e2e8f0",
                      cursor: "pointer",
                      fontSize: "0.85rem",
                      color: "#1e293b",
                      fontWeight: 500,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(formData.signatureRequired)}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          signatureRequired: e.target.checked,
                        }))
                      }
                      style={{ width: "16px", height: "16px", accentColor: "#2563eb", cursor: "pointer" }}
                    />
                    <span>
                      Require signature on printed documents & PDFs
                      <span style={{ display: "block", fontSize: "0.76rem", color: "#64748b", fontWeight: 400 }}>
                        {formData.signatureRequired
                          ? "Enabled: Authorised signatory block (with uploaded signature image, if added) will appear in print."
                          : "Disabled (Signature Not Required): Authorised signatory block and signature image will be completely hidden in print."}
                      </span>
                    </span>
                  </label>
                </div>

                <div className="settings-form-full">
                  <Input
                    label="Company Tagline / Subtitle"
                    name="tagline"
                    value={formData.tagline}
                    onChange={handleChange}
                    placeholder="e.g. Quality You Can Trust | Wholesale & Retail"
                  />
                </div>

                <Input
                  label="Business Name"
                  name="businessName"
                  value={
                    formData.businessName
                  }
                  onChange={handleChange}
                  placeholder="Enter business name"
                  required
                />

                <Select
                  label="Business Type"
                  name="businessType"
                  value={
                    formData.businessType
                  }
                  onChange={handleChange}
                  options={
                    BUSINESS_TYPE_OPTIONS
                  }
                />

                <Input
                  label="Business Email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="business@example.com"
                />

                <Input
                  label="Phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                  maxLength={10}
                />

                <Input
                  label="GST Number"
                  name="gstNo"
                  value={formData.gstNo}
                  onChange={handleChange}
                  placeholder="Enter GST number"
                  maxLength={15}
                />

                <Input
                  label="PAN Number"
                  name="panNo"
                  value={formData.panNo}
                  onChange={handleChange}
                  placeholder="Enter PAN number"
                  maxLength={10}
                />

                <div className="settings-form-full">
                  <Textarea
                    label="Address"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Enter business address"
                    rows={3}
                  />
                </div>

                <Input
                  label="City"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="Enter city"
                />

                <Input
                  label="State"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  placeholder="Enter state"
                />

                <Input
                  label="Pincode"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleChange}
                  placeholder="Enter pincode"
                  maxLength={6}
                />
              </div>

              <div className="settings-card-footer">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={saving || loading}
                >
                  <Save size={16} />

                  {saving
                    ? "Saving..."
                    : "Save Company Settings"}
                </Button>
              </div>
            </div>

            {/* Bank & Payment Details Card */}
            <div className="settings-card" style={{ marginTop: "24px" }}>
              <div className="settings-card-header">
                <div
                  className="settings-card-icon"
                  style={{ background: "#ecfdf5", color: "#059669" }}
                >
                  <Landmark size={18} />
                </div>

                <div>
                  <h2>Bank & UPI Payment Details</h2>
                  <p>
                    These details and UPI QR code appear on invoices, estimates, and receipts
                  </p>
                </div>
              </div>

              <div className="settings-form-grid">
                <Input
                  label="Bank Name"
                  name="bankName"
                  value={formData.bankName}
                  onChange={handleChange}
                  placeholder="e.g. HDFC Bank, State Bank of India"
                />

                <Input
                  label="Account Number"
                  name="accountNo"
                  value={formData.accountNo}
                  onChange={handleChange}
                  placeholder="e.g. 50200012345678"
                />

                <Input
                  label="IFSC Code"
                  name="ifsc"
                  value={formData.ifsc}
                  onChange={handleChange}
                  placeholder="e.g. HDFC0001234"
                  maxLength={11}
                />

                <Input
                  label="Branch Name"
                  name="branch"
                  value={formData.branch}
                  onChange={handleChange}
                  placeholder="e.g. MG Road Branch"
                />

                <div className="settings-form-full">
                  <Input
                    label="UPI ID / VPA (For Dynamic QR Code on Invoices)"
                    name="upi"
                    value={formData.upi}
                    onChange={handleChange}
                    placeholder="e.g. businessname@upi or 9876543210@paytm"
                  />
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: "#64748b",
                      marginTop: "6px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <QrCode size={14} color="#059669" />
                    <span>Invoices, estimates, and receipts will generate a scan-and-pay UPI QR code automatically with the dynamic amount pre-filled.</span>
                  </div>

                  {String(formData.upi || "").trim() && (
                    <div
                      style={{
                        marginTop: "12px",
                        padding: "12px 14px",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ background: "#fff", padding: 6, borderRadius: 8, border: "1px solid #e2e8f0" }}>
                        <QRCodeSVG
                          value={upiLink(
                            {
                              name: formData.businessName?.trim() || "Business",
                              upi: formData.upi.trim(),
                            },
                            { invoiceNumber: "PREVIEW" },
                            {
                              total: Math.round((Number(qrPreviewAmount) || 0) * 100),
                              paid: 0,
                              due: Math.round((Number(qrPreviewAmount) || 0) * 100),
                            },
                            {
                              docLabel: "Invoice",
                              docNumber: "PREVIEW",
                              amountPaise: Math.round((Number(qrPreviewAmount) || 0) * 100),
                            },
                          )}
                          size={86}
                        />
                      </div>

                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={{ fontWeight: 700, fontSize: "0.86rem", color: "#0f172a" }}>
                          Live Dynamic UPI QR Preview
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#475569", marginTop: 2 }}>
                          VPA: <strong>{formData.upi.trim()}</strong>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                          <label style={{ fontSize: "0.76rem", color: "#64748b", fontWeight: 600 }}>
                            Test Amount (₹):
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            value={qrPreviewAmount}
                            onChange={(e) => setQrPreviewAmount(e.target.value)}
                            style={{
                              width: 110,
                              height: 30,
                              padding: "0 8px",
                              border: "1px solid #cbd5e1",
                              borderRadius: 6,
                              fontSize: "0.82rem",
                              fontWeight: 600,
                            }}
                          />
                          <span style={{ fontSize: "0.75rem", color: "#059669", fontWeight: 600 }}>
                            am={(Number(qrPreviewAmount) > 0 ? Number(qrPreviewAmount).toFixed(2) : "0.00")}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  marginTop: "20px",
                  paddingTop: "16px",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "0.95rem" }}>Customer Loyalty Points &amp; Currency</h3>
                    <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "#64748b" }}>
                      Reward customers with points on posted bills and set default billing currency
                    </p>
                  </div>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(formData.loyaltyEnabled)}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, loyaltyEnabled: e.target.checked }))
                      }
                    />
                    <span>Enable Loyalty Points</span>
                  </label>
                </div>

                <div className="settings-form-grid">
                  <div>
                    <label className="form-label">Default Invoice Currency</label>
                    <select
                      name="defaultCurrency"
                      className="form-input"
                      value={formData.defaultCurrency}
                      onChange={handleChange}
                    >
                      {["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD"].map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label="Points Earned per ₹100"
                    name="pointsPer100Rupees"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    disabled={!formData.loyaltyEnabled}
                    value={formData.pointsPer100Rupees}
                    onChange={handleChange}
                  />
                  <Input
                    label="₹ Value per 1 Point"
                    name="rupeesPerPoint"
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.1"
                    disabled={!formData.loyaltyEnabled}
                    value={formData.rupeesPerPoint}
                    onChange={handleChange}
                  />
                  <Input
                    label="Min Points to Redeem"
                    name="minRedeemPoints"
                    type="number"
                    min="0"
                    step="1"
                    disabled={!formData.loyaltyEnabled}
                    value={formData.minRedeemPoints}
                    onChange={handleChange}
                  />
                  <Input
                    label="Max Redeem % per Bill"
                    name="maxRedeemPercent"
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    disabled={!formData.loyaltyEnabled}
                    value={formData.maxRedeemPercent}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div
                style={{
                  marginTop: "20px",
                  paddingTop: "16px",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: formData.razorpayEnabled ? "12px" : "0", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "0.95rem", display: "flex", alignItems: "center", gap: 6 }}>
                      <CreditCard size={16} /> Online Payment Gateway — Razorpay (Optional)
                    </h3>
                    <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "#64748b" }}>
                      Not mandatory — leave disabled if you only accept Cash, Bank Transfer, or UPI QR. Enable to generate Razorpay Pay Links on invoices and auto-mark paid via webhook.
                    </p>
                  </div>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(formData.razorpayEnabled)}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, razorpayEnabled: e.target.checked }))
                      }
                    />
                    <span>Enable Razorpay</span>
                  </label>
                </div>

                {formData.razorpayEnabled && (
                  <>
                    <div className="settings-form-grid">
                      <Input
                        label="Razorpay Key ID"
                        name="razorpayKeyId"
                        value={formData.razorpayKeyId}
                        onChange={handleChange}
                        placeholder="rzp_test_... or rzp_live_..."
                      />
                      <Input
                        label={
                          formData.hasRazorpayKeySecret
                            ? "Key Secret (Saved — leave blank to keep)"
                            : "Razorpay Key Secret"
                        }
                        name="razorpayKeySecret"
                        type="password"
                        value={formData.razorpayKeySecret}
                        onChange={handleChange}
                        placeholder={formData.hasRazorpayKeySecret ? "••••••••••••" : "Enter Key Secret"}
                      />
                      <Input
                        label={
                          formData.hasRazorpayWebhookSecret
                            ? "Webhook Secret (Saved)"
                            : "Razorpay Webhook Secret"
                        }
                        name="razorpayWebhookSecret"
                        type="password"
                        value={formData.razorpayWebhookSecret}
                        onChange={handleChange}
                        placeholder={formData.hasRazorpayWebhookSecret ? "••••••••••••" : "From Razorpay Webhooks"}
                      />
                      <div>
                        <label className="form-label">Deposit Bank Ledger</label>
                        <select
                          name="razorpayLedgerId"
                          className="form-input"
                          value={formData.razorpayLedgerId}
                          onChange={handleChange}
                        >
                          <option value="">Auto-select first active Bank ledger</option>
                          {bankLedgers.map((l) => (
                            <option key={l._id} value={l._id}>
                              {l.code} · {l.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <p style={{ margin: "8px 0 0", fontSize: "0.75rem", color: "#64748b" }}>
                      Optional Razorpay Webhook URL for auto-reconciliation: <code>https://truebillapi.trustiqtech.com/api/webhooks/razorpay</code>
                    </p>
                  </>
                )}
              </div>

              <div className="settings-card-footer">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={saving || loading}
                >
                  <Save size={16} />

                  {saving
                    ? "Saving..."
                    : "Save Company & Bank Details"}
                </Button>
              </div>
            </div>
          </form>

          {/* Branches & Multiple Locations */}
          <div className="settings-card">
            <div
              className="settings-card-header"
              style={{
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div
                  className="settings-card-icon"
                  style={{ background: "#f0fdf4", color: "#16a34a" }}
                >
                  <GitBranch size={18} />
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <h2>Branches & Locations</h2>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        padding: "2px 8px",
                        borderRadius: 12,
                        background: "#f1f5f9",
                        color: "#475569",
                        fontWeight: 600,
                      }}
                    >
                      {branches.length} {branches.length === 1 ? "Branch" : "Branches"}
                    </span>
                  </div>
                  <p>
                    Manage physical branches, warehouses, showrooms, and city stores for this company
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {branchLimits && (
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: "#64748b",
                      fontWeight: 500,
                    }}
                  >
                    Limit:{" "}
                    {branchLimits.branches === null
                      ? "Unlimited"
                      : `${branches.length} / ${branchLimits.branches}`}{" "}
                    ({branchLimits.plan?.toUpperCase()})
                  </span>
                )}
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleAddBranchClick}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    fontSize: "0.875rem",
                  }}
                >
                  <Plus size={15} />
                  Add Branch
                </Button>
              </div>
            </div>

            {branchesLoading ? (
              <div
                style={{
                  padding: "24px 0",
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: "0.875rem",
                }}
              >
                <RefreshCw
                  size={18}
                  className="spin-icon"
                  style={{
                    display: "inline-block",
                    marginRight: 8,
                    verticalAlign: "middle",
                  }}
                />
                Loading branches...
              </div>
            ) : branches.length === 0 ? (
              <div
                style={{
                  padding: "32px 16px",
                  textAlign: "center",
                  background: "#f8fafc",
                  borderRadius: 8,
                  border: "1px dashed #cbd5e1",
                }}
              >
                <GitBranch
                  size={28}
                  style={{ color: "#94a3b8", margin: "0 auto 8px" }}
                />
                <p
                  style={{
                    margin: "0 0 4px",
                    fontWeight: 600,
                    color: "#334155",
                  }}
                >
                  No branches found
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.8125rem",
                    color: "#64748b",
                  }}
                >
                  Create your first branch to organize multiple outlets and locations.
                </p>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 12,
                  marginTop: 8,
                }}
              >
                {branches.map((b) => (
                  <div
                    key={b._id}
                    style={{
                      border: b.isMain
                        ? "1.5px solid #16a34a"
                        : "1px solid #e2e8f0",
                      background: b.isMain ? "#f0fdf4" : "#ffffff",
                      borderRadius: 10,
                      padding: "14px 16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 700,
                              fontSize: "0.95rem",
                              color: "#0f172a",
                            }}
                          >
                            {b.name}
                          </span>
                          {b.code && (
                            <span
                              style={{
                                fontSize: "0.7rem",
                                background: "#e2e8f0",
                                color: "#475569",
                                padding: "1px 6px",
                                borderRadius: 4,
                                fontWeight: 600,
                              }}
                            >
                              {b.code}
                            </span>
                          )}
                        </div>
                        {b.isMain && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              fontSize: "0.7rem",
                              background: "#dcfce7",
                              color: "#15803d",
                              padding: "2px 8px",
                              borderRadius: 12,
                              fontWeight: 700,
                              marginTop: 4,
                            }}
                          >
                            <CheckCircle2 size={11} />
                            Main Head Branch
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: "0.8125rem",
                        color: "#475569",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        marginTop: 4,
                      }}
                    >
                      {(b.phone || b.email) && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          {b.phone && (
                            <span
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <Phone size={12} color="#64748b" />
                              {b.phone}
                            </span>
                          )}
                          {b.email && (
                            <span
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <Mail size={12} color="#64748b" />
                              {b.email}
                            </span>
                          )}
                        </div>
                      )}

                      {b.gstNo && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <FileText size={12} color="#64748b" />
                          <span>GST: {b.gstNo}</span>
                        </div>
                      )}

                      {(b.address?.city || b.address?.state) && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <MapPin size={12} color="#64748b" />
                          <span>
                            {[
                              b.address?.street,
                              b.address?.city,
                              b.address?.state,
                              b.address?.pincode,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Plan limit upgrade banner prompt if basic */}
            {branchLimits?.plan === "basic" && (
              <div
                style={{
                  marginTop: 14,
                  padding: "10px 14px",
                  borderRadius: 8,
                  background: "#fffbeb",
                  border: "1px solid #fef3c7",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Crown size={16} color="#d97706" />
                  <span
                    style={{
                      fontSize: "0.8125rem",
                      color: "#92400e",
                      fontWeight: 500,
                    }}
                  >
                    Basic Plan allows 1 branch. Upgrade to Standard or Premium to add multiple branches & warehouses!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddBranchClick}
                  style={{
                    background: "#d97706",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 6,
                    padding: "4px 10px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  View Plans
                </button>
              </div>
            )}
          </div>

          <div className="settings-card">
            <div
              className="settings-card-header"
              style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div
                  className="settings-card-icon"
                  style={{ background: "#eff6ff", color: "#2563eb" }}
                >
                  <Keyboard size={18} />
                </div>
                <div>
                  <h2>Keyboard Shortcuts for Pages</h2>
                  <p>
                    Click any box and press a key combination (e.g. Alt + S, Alt + P, F2–F10) to jump directly to that page anywhere in the app
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="bcx-btn"
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    fontSize: 12,
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    cursor: "pointer",
                  }}
                  onClick={() => {
                    const preset = {};
                    DEFAULT_SHORTCUT_PRESETS.forEach((p) => {
                      preset[p.route] = p.shortcut;
                    });
                    setShortcutMap(preset);
                    toast.success("Suggested shortcuts filled — click Save Shortcuts to apply");
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Load Suggested</span>
                </button>
                <button
                  type="button"
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: "1px solid #fecaca",
                    background: "#fef2f2",
                    color: "#dc2626",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                  onClick={() => setShortcutMap({})}
                >
                  Clear All
                </button>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                gap: 12,
                marginTop: 8,
              }}
            >
              {SHORTCUT_PAGES.map((pg) => {
                const currentKey = shortcutMap[pg.route] || "";
                return (
                  <div
                    key={pg.route}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 12px",
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                      background: "#f8fafc",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>
                        {pg.label}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {pg.route}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                      <input
                        type="text"
                        readOnly
                        data-shortcut-recorder="1"
                        value={currentKey}
                        placeholder="Press keys..."
                        title="Click and press e.g. Alt+S or F4"
                        style={{
                          width: 118,
                          height: 32,
                          padding: "0 8px",
                          borderRadius: 7,
                          border: currentKey ? "1.5px solid #2563eb" : "1px solid #cbd5e1",
                          background: "#ffffff",
                          color: currentKey ? "#1d4ed8" : "#64748b",
                          fontSize: 12,
                          fontWeight: 700,
                          textAlign: "center",
                          cursor: "pointer",
                        }}
                        onKeyDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (e.key === "Backspace" || e.key === "Delete") {
                            setShortcutMap((prev) => {
                              const next = { ...prev };
                              delete next[pg.route];
                              return next;
                            });
                            return;
                          }
                          const recorded = recordShortcutFromEvent(e);
                          if (!recorded) return;
                          if (recorded.error) {
                            toast.error(recorded.error);
                            return;
                          }
                          const conflict = SHORTCUT_PAGES.find(
                            (other) =>
                              other.route !== pg.route &&
                              (shortcutMap[other.route] || "").toUpperCase() ===
                                recorded.combo.toUpperCase(),
                          );
                          if (conflict) {
                            toast.error(
                              `${recorded.combo} is already assigned to "${conflict.label}"`,
                            );
                            return;
                          }
                          setShortcutMap((prev) => ({
                            ...prev,
                            [pg.route]: recorded.combo,
                          }));
                        }}
                      />
                      {currentKey && (
                        <button
                          type="button"
                          aria-label={`Clear shortcut for ${pg.label}`}
                          onClick={() =>
                            setShortcutMap((prev) => {
                              const next = { ...prev };
                              delete next[pg.route];
                              return next;
                            })
                          }
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 6,
                            border: "1px solid #e2e8f0",
                            background: "#ffffff",
                            color: "#64748b",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                          }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="settings-card-footer" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <div className="settings-info">
                <CheckCircle2 size={16} />
                <span>
                  Press Backspace/Delete inside any box to remove its shortcut.
                </span>
              </div>
              <Button
                type="button"
                variant="primary"
                disabled={savingShortcuts || saving || loading}
                onClick={async () => {
                  const { tenantId } = getCurrentTenantContext();
                  if (!tenantId) {
                    toast.error("Your account is not linked to a company");
                    return;
                  }
                  const pageShortcuts = SHORTCUT_PAGES.filter(
                    (p) => shortcutMap[p.route],
                  ).map((p) => ({
                    route: p.route,
                    shortcut: shortcutMap[p.route],
                    label: p.label,
                  }));
                  try {
                    setSavingShortcuts(true);
                    const res = await api.tenants.update(tenantId, { pageShortcuts });
                    const updated = res?.data?.tenant || {
                      ...(tenant || {}),
                      pageShortcuts,
                    };
                    setTenant(updated);
                    localStorage.setItem("tenant", JSON.stringify(updated));
                    sessionStorage.setItem("selectedTenant", JSON.stringify(updated));
                    const rawUser = localStorage.getItem("user");
                    if (rawUser) {
                      const parsedUser = JSON.parse(rawUser);
                      if (parsedUser && typeof parsedUser === "object") {
                        parsedUser.tenant = {
                          ...(parsedUser.tenant || {}),
                          pageShortcuts: updated.pageShortcuts || pageShortcuts,
                        };
                        localStorage.setItem("user", JSON.stringify(parsedUser));
                      }
                    }
                    window.dispatchEvent(new Event("tenantUpdated"));
                    toast.success("Page shortcuts saved");
                  } catch (err) {
                    toast.error(
                      err?.response?.data?.message ||
                        err?.message ||
                        "Failed to save shortcuts",
                    );
                  } finally {
                    setSavingShortcuts(false);
                  }
                }}
              >
                <Save size={16} />
                {savingShortcuts ? "Saving..." : "Save Shortcuts"}
              </Button>
            </div>
          </div>

          <div className="settings-card">
            <div className="settings-card-header">
              <div className="settings-card-icon">
                <Palette size={18} />
              </div>

              <div>
                <h2>Appearance</h2>

                <p>
                  Choose your application
                  theme
                </p>
              </div>
            </div>

            <div className="settings-form-grid">
              <Select
                label="Theme"
                name="theme"
                value={theme}
                onChange={handleThemeChange}
                options={THEME_OPTIONS}
              />

              <div className="theme-preview">
                <div className="theme-preview-primary" />

                <div className="theme-preview-soft" />

                <div className="theme-preview-text">
                  <strong>
                    {theme} theme
                  </strong>

                  <span>
                    Applied across the
                    application
                  </span>
                </div>
              </div>
            </div>

            <div className="settings-card-footer">
              <div className="settings-info">
                <CheckCircle2 size={16} />

                <span>
                  Theme is saved on this
                  device and applied
                  globally.
                </span>
              </div>
            </div>
          </div>

          {tenant && (
            <div className="settings-card">
              <div className="settings-card-header">
                <div className="settings-card-icon">
                  <CheckCircle2 size={18} />
                </div>

                <div>
                  <h2>Subscription</h2>

                  <p>
                    Current company
                    subscription details
                  </p>
                </div>
              </div>

              <div className="subscription-details">
                <div>
                  <span>Client Code</span>

                  <strong>
                    {tenant.clientCode ||
                      "-"}
                  </strong>
                </div>

                <div>
                  <span>Plan</span>

                  <strong>
                    {tenant.subscriptionPlan ||
                      "-"}
                  </strong>
                </div>

                <div>
                  <span>Status</span>

                  <strong>
                    {tenant.status || "-"}
                  </strong>
                </div>

                <div>
                  <span>Valid Till</span>

                  <strong>
                    {tenant.subscriptionEnd
                      ? new Date(
                          tenant.subscriptionEnd,
                        ).toLocaleDateString(
                          "en-IN",
                        )
                      : "-"}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Business / Company Modal */}
      <AddBusinessModal
        isOpen={isAddCompanyOpen}
        onClose={() => setIsAddCompanyOpen(false)}
        onSuccess={() => {
          fetchBranches();
          loadCompanySettings();
        }}
        onLimitReached={() => setIsUpgradeModalOpen(true)}
      />

      {/* Add Branch Modal */}
      <AddBranchModal
        isOpen={isAddBranchOpen}
        onClose={() => setIsAddBranchOpen(false)}
        onSuccess={fetchBranches}
        onLimitReached={(banner) => {
          setUpgradeBannerData(banner);
          setIsUpgradeModalOpen(true);
        }}
      />

      {/* Upgrade Ad Modal (shown when Basic plan limit reached) */}
      <UpgradeAdModal
        isOpen={isUpgradeModalOpen}
        banner={upgradeBannerData}
        onClose={() => setIsUpgradeModalOpen(false)}
      />
    </div>
  );
}

export default CompanySettings;