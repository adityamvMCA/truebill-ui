import React from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useSubscription } from "../../context/SubscriptionContext";

const hasUserRouteAccess = (user, featureCode) => {
  if (!featureCode) return true;

  const isDeveloper = user?.platformRole === "developer";
  const isSupport = user?.platformRole === "support";
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  if (isDeveloper || isSupport || isAdmin) {
    return true;
  }

  const normFeature = String(featureCode || "").trim().toLowerCase();
  if (!normFeature || normFeature === "dashboard") {
    return true;
  }

  const perms = Array.isArray(user?.permissions) ? user.permissions : [];
  if (perms.length === 0) {
    return !normFeature.startsWith("settings.");
  }

  const permSet = new Set(perms.map((p) => String(p || "").trim().toLowerCase()));

  if (permSet.has(normFeature)) {
    return true;
  }

  // Parent gate (e.g., "sales") succeeds if the user has that parent or any child under it
  if (!normFeature.includes(".")) {
    for (const p of permSet) {
      if (p.startsWith(`${normFeature}.`)) return true;
    }
  }

  // Action/module aliases mapped onto feature keys
  if (normFeature.startsWith("hr.") && (permSet.has("hr.view") || permSet.has("hr.manage"))) {
    return true;
  }
  if (
    normFeature.startsWith("assets.") &&
    (permSet.has("fixedasset.view") || permSet.has("fixedasset.manage"))
  ) {
    return true;
  }
  if (normFeature === "gst.taxconfiguration" && permSet.has("taxconfiguration.view")) {
    return true;
  }
  if (normFeature === "bank.reconciliation" && permSet.has("bankreconciliation.view")) {
    return true;
  }
  if (
    normFeature === "reports.accounting" &&
    (permSet.has("cashare.view") || permSet.has("cashare.send") || permSet.has("cashare.manage"))
  ) {
    return true;
  }

  return false;
};

const FeatureRoute = ({ feature, children }) => {
  const navigate = useNavigate();
  const { subscription, hasFeature } = useSubscription();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  if (user.platformRole === "developer") return children;
  if (subscription && !subscription.valid)
    return <Navigate to="/billing/renew" replace />;
  if (!hasFeature(feature))
    return <Navigate to="/upgrade" replace state={{ feature }} />;

  if (!hasUserRouteAccess(user, feature)) {
    return (
      <div
        style={{
          maxWidth: 540,
          margin: "60px auto",
          padding: "28px 24px",
          borderRadius: 14,
          border: "1px solid var(--border-color, #e2e8f0)",
          background: "var(--card-bg, #ffffff)",
          textAlign: "center",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "50%",
            margin: "0 auto 14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#fef2f2",
            color: "#dc2626",
          }}
        >
          <ShieldAlert size={26} />
        </div>
        <h2 style={{ margin: "0 0 8px", color: "var(--text-primary, #0f172a)" }}>
          Access Restricted
        </h2>
        <p
          style={{
            margin: "0 0 18px",
            fontSize: 14,
            lineHeight: 1.55,
            color: "var(--text-secondary, #475569)",
          }}
        >
          Your role (<strong>{user?.role || "user"}</strong>) is restricted from accessing this
          section. Ask your company <strong>Admin</strong> to grant access if required.
        </p>
        <button
          type="button"
          className="primary-button"
          onClick={() => navigate("/dashboard", { replace: true })}
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return children;
};

export default FeatureRoute;
