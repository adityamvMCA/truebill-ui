import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  LayoutList,
  Package,
  Palette,
  Receipt,
  ScanBarcode,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";

import routes from "../../../config/routes";
import authApi from "../../../services/modules/auth.api";
import "./AppTour.css";

const TOUR_EVENT = "truebill:start-tour";
const STORAGE_PREFIX = "truebill-tour-done";

export function startAppTour() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TOUR_EVENT));
  }
}

const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const getUserTourKey = () => {
  const u = getStoredUser();
  const id = u?._id || u?.id || u?.userId || u?.email || "guest";
  return `${STORAGE_PREFIX}:${id}`;
};

const isTourDismissed = () => {
  try {
    const u = getStoredUser();
    if (u?.tourCompleted) return true;
    return localStorage.getItem(getUserTourKey()) === "1";
  } catch {
    return false;
  }
};

const STEPS = [
  {
    id: "welcome",
    title: "Welcome to TrueBill ERP!",
    description:
      "Your all-in-one GST billing, barcode POS, inventory, and accounting workspace. Take a quick 1-minute tour to get started faster.",
    tip: "Tip: You can replay this tour anytime from the ? Help icon in the top bar.",
    icon: Sparkles,
  },
  {
    id: "search",
    title: "Instant Global Search",
    description:
      "Search Customers, Suppliers, Invoices, Purchase Bills, Products, or jump straight to any screen without hunting through menus.",
    tip: "Shortcut: Press Ctrl + K anywhere to jump to search.",
    selector: ".global-search",
    icon: Search,
  },
  {
    id: "sidebar",
    title: "All Business Modules",
    description:
      "Create Sales Invoices, Quick Bills & POS, Purchase Bills, manage Stock & Barcodes, file GST Reports, and review Accounting from the navigation menu.",
    selector: ".sidebar",
    mobileSelector: ".menu-button",
    icon: LayoutList,
  },
  {
    id: "company",
    title: "Company & Branch Switcher",
    description:
      "See your active business at a glance. Admins can switch between companies or add a new company/branch from here.",
    selector: ".company-selector",
    icon: Building2,
  },
  {
    id: "tools",
    title: "Theme, Alerts & Mobile App",
    description:
      "Check real-time notifications, change ERP theme colors, or install the TrueBill Android app for camera barcode scanning & mobile billing.",
    selector: ".header-right",
    icon: Palette,
  },
  {
    id: "dashboard",
    title: "Live Business Dashboard",
    description:
      "Monitor Sales, Purchases, Receivables, Payables, Expenses, and Net Profit in real time across any date range.",
    selector: ".dbd-cards",
    route: routes.dashboard.index,
    icon: BarChart3,
  },
  {
    id: "quickstart",
    title: "You're Ready to Bill!",
    description:
      "Pick any quick action below to start right away — just like myBillBook & Vyapar:",
    icon: Compass,
    isFinal: true,
  },
];

const QUICK_ACTIONS = [
  {
    label: "Create Sales Invoice",
    route: routes.sales.createInvoice,
    icon: FileText,
  },
  {
    label: "Quick Bill / POS",
    route: routes.sales.quickBill,
    icon: Receipt,
  },
  {
    label: "Products & Barcodes",
    route: routes.inventory.products,
    icon: ScanBarcode,
  },
  {
    label: "Create Purchase Bill",
    route: routes.purchase.createInvoice,
    icon: ShoppingBag,
  },
];

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

function computeCardPosition(rect, cardWidth = 390, cardHeight = 270) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 12;
  const gap = 14;

  if (!rect) return null;

  // Prefer placing below, then above, then right, then left
  let top;
  let left;

  if (rect.bottom + gap + cardHeight <= vh - pad) {
    top = rect.bottom + gap;
    left = clamp(rect.left, pad, vw - cardWidth - pad);
  } else if (rect.top - gap - cardHeight >= pad) {
    top = rect.top - gap - cardHeight;
    left = clamp(rect.left, pad, vw - cardWidth - pad);
  } else if (rect.right + gap + cardWidth <= vw - pad) {
    top = clamp(rect.top, pad, vh - cardHeight - pad);
    left = rect.right + gap;
  } else if (rect.left - gap - cardWidth >= pad) {
    top = clamp(rect.top, pad, vh - cardHeight - pad);
    left = rect.left - gap - cardWidth;
  } else {
    return null; // fall back to centered
  }

  return { top, left };
}

export default function AppTour() {
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const openedManuallyRef = useRef(false);

  const step = STEPS[stepIdx] || STEPS[0];

  const markDone = useCallback(() => {
    try {
      localStorage.setItem(getUserTourKey(), "1");
      const u = getStoredUser();
      if (u && !u.tourCompleted) {
        localStorage.setItem("user", JSON.stringify({ ...u, tourCompleted: true }));
      }
      if (localStorage.getItem("token")) {
        authApi.completeTour().catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }, []);

  const closeTour = useCallback(() => {
    markDone();
    openedManuallyRef.current = false;
    setOpen(false);
  }, [markDone]);

  // First-time auto-start inside MainLayout
  useEffect(() => {
    let timer;
    try {
      if (localStorage.getItem("token") && !isTourDismissed()) {
        timer = setTimeout(() => {
          if (!isTourDismissed()) {
            openedManuallyRef.current = false;
            setStepIdx(0);
            setOpen(true);
          }
        }, 800);
      }
    } catch {
      /* ignore */
    }

    const onUserChanged = () => {
      if (isTourDismissed()) {
        if (timer) clearTimeout(timer);
        if (!openedManuallyRef.current) {
          setOpen(false);
        }
      }
    };

    window.addEventListener("userChanged", onUserChanged);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("userChanged", onUserChanged);
    };
  }, []);

  // Manual replay via ? Help button or Profile menu
  useEffect(() => {
    const onStart = () => {
      openedManuallyRef.current = true;
      setStepIdx(0);
      setOpen(true);
    };
    window.addEventListener(TOUR_EVENT, onStart);
    return () => window.removeEventListener(TOUR_EVENT, onStart);
  }, []);

  // Navigate to step.route if needed (e.g., Dashboard step)
  useEffect(() => {
    if (!open || !step.route) return;
    if (!location.pathname.startsWith(step.route)) {
      navigate(step.route);
    }
  }, [open, step.route, location.pathname, navigate]);

  const measureTarget = useCallback(() => {
    if (!open) {
      setTargetRect(null);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const selector =
      isMobile && step.mobileSelector ? step.mobileSelector : step.selector;

    if (!selector) {
      setTargetRect(null);
      return;
    }

    const el = document.querySelector(selector);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      setTargetRect(null);
      return;
    }

    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    setTargetRect({
      top: Math.max(4, rect.top - 5),
      left: Math.max(4, rect.left - 5),
      width: Math.min(window.innerWidth - 8, rect.width + 10),
      height: Math.min(window.innerHeight - 8, rect.height + 10),
      right: rect.right + 5,
      bottom: rect.bottom + 5,
    });
  }, [open, step]);

  useLayoutEffect(() => {
    measureTarget();
    if (!open) return undefined;
    const t = setTimeout(measureTarget, 220);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, measureTarget, location.pathname]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        closeTour();
      } else if (e.key === "ArrowRight") {
        if (stepIdx < STEPS.length - 1) setStepIdx((i) => i + 1);
        else closeTour();
      } else if (e.key === "ArrowLeft") {
        if (stepIdx > 0) setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stepIdx, closeTour]);

  const cardPos = useMemo(
    () =>
      computeCardPosition(
        targetRect,
        Math.min(390, typeof window !== "undefined" ? window.innerWidth - 24 : 390),
        step.isFinal ? 330 : 250,
      ),
    [targetRect, step.isFinal],
  );

  if (!open) return null;

  const Icon = step.icon || Package;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  return createPortal(
    <>
      {targetRect ? (
        <>
          <div
            style={{ position: "fixed", inset: 0, zIndex: 9990 }}
            onClick={closeTour}
          />
          <div
            className="apptour-spotlight"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          />
        </>
      ) : (
        <div className="apptour-backdrop" onClick={closeTour} />
      )}

      <div
        className={`apptour-card${!cardPos ? " is-centered" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={step.title}
        style={cardPos ? { top: cardPos.top, left: cardPos.left } : undefined}
      >
        <div className="apptour-head">
          <div className="apptour-badge-row">
            <span className="apptour-icon">
              <Icon size={18} />
            </span>
            <span className="apptour-step-pill">
              Step {stepIdx + 1} of {STEPS.length}
            </span>
          </div>
          <button
            type="button"
            className="apptour-close"
            aria-label="Close tour"
            onClick={closeTour}
          >
            <X size={16} />
          </button>
        </div>

        <h3 className="apptour-title">{step.title}</h3>
        <p className="apptour-desc">{step.description}</p>

        {step.tip && <div className="apptour-tip">{step.tip}</div>}

        {step.isFinal && (
          <div className="apptour-quick-grid">
            {QUICK_ACTIONS.map((qa) => {
              const QaIcon = qa.icon;
              return (
                <button
                  key={qa.route}
                  type="button"
                  className="apptour-quick-btn"
                  onClick={() => {
                    closeTour();
                    navigate(qa.route);
                  }}
                >
                  <QaIcon size={15} />
                  <span>{qa.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="apptour-dots" aria-label="Tour progress">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`apptour-dot${i === stepIdx ? " active" : ""}`}
              aria-label={`Go to step ${i + 1}`}
              onClick={() => setStepIdx(i)}
            />
          ))}
        </div>

        <div className="apptour-footer">
          <button type="button" className="apptour-btn-ghost" onClick={closeTour}>
            {isLast ? "Close" : "Skip tour"}
          </button>

          <div className="apptour-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="apptour-btn-secondary"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={15} />
                Back
              </button>
            )}
            <button
              type="button"
              className="apptour-btn-primary"
              onClick={() => {
                if (isLast) closeTour();
                else setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
              }}
            >
              <span>{isFirst ? "Start Tour" : isLast ? "Finish" : "Next"}</span>
              {!isLast && <ChevronRight size={15} />}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
