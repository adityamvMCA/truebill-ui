// import { useCallback, useEffect, useMemo, useState } from "react";
// import { useLocation, useNavigate } from "react-router-dom";
// import toast from "react-hot-toast";

// import api from "../services/api";
// import {
//   LayoutDashboard,
//   ShoppingCart,
//   Package,
//   Calculator,
//   ClipboardList,
//   Receipt,
//   Users,
//   Truck,
//   BarChart3,
//   ReceiptText,
//   Landmark,
//   Wallet,
//   Factory,
//   UsersRound,
//   Box,
//   Settings,
//   X,
//   ChevronRight,
//   FileText,
//   ShoppingBag,
//   RotateCcw,
//   ClipboardCheck,
//   Send,
//   GitCompare,
//   ClipboardPlus,
//   Warehouse,
//   ArrowLeftRight,
//   SlidersHorizontal,
//   CircleDollarSign,
//   BookOpen,
//   BookText,
//   HandCoins,
//   CreditCard,
//   RefreshCcw,
//   PlusCircle,
//   CheckCircle,
//   FilePlus,
//   FileMinus,
//   UserPlus,
//   Users2,
//   Tags,
//   Ruler,
//   List,
//   PieChart,
//   ReceiptIndianRupee,
//   Settings2,
//   Building2,
//   ArrowDownCircle,
//   ArrowUpCircle,
//   ClipboardPen,
//   Layers3,
//   UserRound,
//   CalendarDays,
//   Monitor,
//   Percent,
//   Bell,
//   FileSearch,
//   PackageCheck,
//   Scale,
//   Undo2,
//   ListTree,
// } from "lucide-react";

// const iconMap = {
//   FileSearch,
//   PackageCheck,
//   Scale,
//   Undo2,
//   ListTree,
//   LayoutDashboard,
//   ShoppingCart,
//   Package,
//   Calculator,
//   ClipboardList,
//   Receipt,
//   Users,
//   Truck,
//   BarChart3,
//   ChartIcon: BarChart3,
//   ReceiptText,
//   Landmark,
//   Wallet,
//   Factory,
//   UsersRound,
//   Box,
//   Settings,
//   X,
//   ChevronRight,
//   FileText,
//   ShoppingBag,
//   RotateCcw,
//   ClipboardCheck,
//   Send,
//   GitCompare,
//   ClipboardPlus,
//   Warehouse,
//   ArrowLeftRight,
//   SlidersHorizontal,
//   CircleDollarSign,
//   BookOpen,
//   BookText,
//   HandCoins,
//   CreditCard,
//   RefreshCcw,
//   PlusCircle,
//   CheckCircle,
//   FilePlus,
//   FileMinus,
//   UserPlus,
//   Users2,
//   Tags,
//   Ruler,
//   List,
//   PieChart,
//   ReceiptIndianRupee,
//   Settings2,
//   Building2,
//   ArrowDownCircle,
//   ArrowUpCircle,
//   ClipboardPen,
//   Layers3,
//   UserRound,
//   CalendarDays,
//   Monitor,
//   Percent,
//   Bell,
//   BellIcon: Bell,
// };

// const getIcon = (iconName) => {
//   if (!iconName) {
//     return LayoutDashboard;
//   }

//   return iconMap[iconName] || LayoutDashboard;
// };

// const normalizePath = (path) => {
//   if (!path) {
//     return "";
//   }

//   const trimmed = String(path).trim();

//   if (trimmed.length > 1) {
//     return trimmed.replace(/\/+$/, "");
//   }

//   return trimmed;
// };

// const isPathActive = (menuPath, currentPath) => {
//   if (!menuPath) {
//     return false;
//   }

//   return currentPath === menuPath || currentPath.startsWith(`${menuPath}/`);
// };

// const getMenuItems = (responseData) => {
//   const menuGroups = Array.isArray(responseData?.menuGroups)
//     ? responseData.menuGroups
//     : Array.isArray(responseData?.data?.menuGroups)
//       ? responseData.data.menuGroups
//       : [];

//   return menuGroups
//     .flatMap((group) => (Array.isArray(group?.items) ? group.items : []))
//     .map((item) => ({
//       ...item,
//       label: String(item.label || ""),
//       path: item.path || null,
//       icon: getIcon(item.icon),
//       children: (Array.isArray(item.children) ? item.children : [])
//         .filter((child) => child && child.isActive !== false)
//         .map((child) => ({
//           ...child,
//           label: String(child.label || ""),
//           path: child.path || null,
//           icon: getIcon(child.icon),
//         }))
//         .sort((a, b) => Number(a.order || 0) - Number(b.order || 0)),
//     }))
//     .filter(
//       (item) =>
//         item.label &&
//         item.isActive !== false &&
//         (item.path || item.children.length > 0),
//     );
// };

// function Sidebar({ collapsed = false, mobileOpen = false, onMobileClose }) {
//   const [openMenu, setOpenMenu] = useState(null);
//   const [menuItems, setMenuItems] = useState([]);
//   const [menuLoading, setMenuLoading] = useState(true);

//   const navigate = useNavigate();
//   const location = useLocation();

//   const currentPath = useMemo(
//     () => normalizePath(location.pathname),
//     [location.pathname],
//   );

//   const loadMenu = useCallback(async () => {
//     try {
//       setMenuLoading(true);

//       const response = await api.menu.getMenu("truebill");

//       setMenuItems(getMenuItems(response?.data));
//     } catch (error) {
//       console.error("Failed to load sidebar menu:", error);

//       toast.error(error?.response?.data?.message || "Unable to load menu");

//       setMenuItems([]);
//     } finally {
//       setMenuLoading(false);
//     }
//   }, [isDeveloper]);

//   useEffect(() => {
//     loadMenu();
//   }, [loadMenu]);

//   useEffect(() => {
//     const activeParentIndex = menuItems.findIndex((item) => {
//       const parentPath = normalizePath(item.path);

//       const hasActiveChild = item.children.some((child) =>
//         isPathActive(normalizePath(child.path), currentPath),
//       );

//       return hasActiveChild || isPathActive(parentPath, currentPath);
//     });

//     if (activeParentIndex !== -1) {
//       setOpenMenu(activeParentIndex);
//     }
//   }, [currentPath, menuItems]);

//   const closeMobileSidebar = () => {
//     if (window.innerWidth < 768 && onMobileClose) {
//       onMobileClose();
//     }
//   };

//   const handleParentClick = (item, index) => {
//     const hasChildren = item.children.length > 0;

//     if (hasChildren) {
//       // Only expand / collapse the submenu.
//       // Keep the sidebar open on mobile so the user can pick a sub menu item.
//       // The sidebar closes in handleChildClick after a sub menu is selected.
//       setOpenMenu((previous) => (previous === index ? null : index));

//       return;
//     }

//     if (item.path) {
//       navigate(item.path);
//     }

//     closeMobileSidebar();
//   };

//   const handleMouseEnter = (item, index) => {
//     if (collapsed && window.innerWidth >= 768 && item.children.length > 0) {
//       setOpenMenu(index);
//     }
//   };

//   const handleMouseLeave = (item) => {
//     if (collapsed && window.innerWidth >= 768 && item.children.length > 0) {
//       setOpenMenu(null);
//     }
//   };

//   const handleChildClick = (child) => {
//     if (child.path) {
//       navigate(child.path);
//     }

//     closeMobileSidebar();
//   };

//   return (
//     <aside
//       className={`sidebar ${collapsed ? "sidebar-collapsed" : ""} ${
//         mobileOpen ? "sidebar-mobile-open" : ""
//       }`}
//     >
//       <div className="sidebar-logo">
//         <div className="logo-icon">T</div>

//         <div className="logo-text">
//           <span className="logo-main">TrustIQ</span>

//           <span className="logo-erp">ERP</span>
//         </div>

//         <button
//           type="button"
//           className="sidebar-close-button"
//           onClick={onMobileClose}
//           aria-label="Close sidebar"
//         >
//           <X size={20} />
//         </button>
//       </div>

//       <nav className="sidebar-menu">
//         {menuLoading && menuItems.length === 0 ? (
//           <div className="sidebar-loading">
//             <RefreshCcw size={20} className="spin-icon" />

//             <span>Loading menu...</span>
//           </div>
//         ) : menuItems.length === 0 ? (
//           <div className="sidebar-empty">
//             <span>No menus available</span>
//           </div>
//         ) : (
//           menuItems.map((item, index) => {
//             const Icon = item.icon || LayoutDashboard;

//             const isOpen = openMenu === index;

//             const parentPath = normalizePath(item.path);

//             const childIsActive = item.children.some((child) =>
//               isPathActive(normalizePath(child.path), currentPath),
//             );

//             const parentIsActive =
//               isPathActive(parentPath, currentPath) || childIsActive;

//             const hasChildren = item.children.length > 0;

//             return (
//               <div
//                 key={item._id || item.id || `${item.label}-${index}`}
//                 className="sidebar-menu-group"
//                 onMouseEnter={() => handleMouseEnter(item, index)}
//                 onMouseLeave={() => handleMouseLeave(item)}
//               >
//                 <div
//                   role="button"
//                   tabIndex={0}
//                   aria-expanded={hasChildren ? isOpen : undefined}
//                   className={`sidebar-item ${
//                     parentIsActive ? "sidebar-item-active" : ""
//                   } ${isOpen ? "sidebar-item-open" : ""}`}
//                   title={collapsed ? item.label : ""}
//                   onClick={() => handleParentClick(item, index)}
//                   onKeyDown={(event) => {
//                     if (event.key === "Enter" || event.key === " ") {
//                       event.preventDefault();

//                       handleParentClick(item, index);
//                     }
//                   }}
//                 >
//                   <Icon size={19} strokeWidth={1.8} />

//                   <span className="sidebar-item-label">{item.label}</span>

//                   {hasChildren && (
//                     <ChevronRight
//                       size={16}
//                       className={`sidebar-chevron ${
//                         isOpen ? "sidebar-chevron-open" : ""
//                       }`}
//                     />
//                   )}
//                 </div>

//                 {hasChildren && (
//                   <div
//                     className={`sidebar-submenu ${
//                       isOpen ? "sidebar-submenu-open" : ""
//                     }`}
//                   >
//                     {item.children.map((child, childIndex) => {
//                       const ChildIcon = child.icon || LayoutDashboard;

//                       const childPath = normalizePath(child.path);

//                       const childIsCurrent = isPathActive(
//                         childPath,
//                         currentPath,
//                       );

//                       return (
//                         <div
//                           key={
//                             child.id ||
//                             child._id ||
//                             `${child.label}-${childIndex}`
//                           }
//                           role="button"
//                           tabIndex={0}
//                           className={`sidebar-submenu-item ${
//                             childIsCurrent ? "sidebar-submenu-item-active" : ""
//                           }`}
//                           title={child.label}
//                           onClick={() => handleChildClick(child)}
//                           onKeyDown={(event) => {
//                             if (event.key === "Enter" || event.key === " ") {
//                               event.preventDefault();

//                               handleChildClick(child);
//                             }
//                           }}
//                         >
//                           <ChildIcon
//                             size={15}
//                             strokeWidth={1.8}
//                             className="submenu-icon"
//                           />

//                           <span>{child.label}</span>
//                         </div>
//                       );
//                     })}
//                   </div>
//                 )}
//               </div>
//             );
//           })
//         )}
//       </nav>
//     </aside>
//   );
// }

// export default Sidebar;

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import api from "../services/api";
import developerBackupApi from "../services/modules/developerBackupApi";
import useAuth from "../hooks/useAuth";

import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Calculator,
  ClipboardList,
  Receipt,
  Users,
  Truck,
  BarChart3,
  ReceiptText,
  Landmark,
  Wallet,
  Factory,
  UsersRound,
  Box,
  Boxes,
  Settings,
  X,
  ChevronRight,
  FileText,
  ShoppingBag,
  RotateCcw,
  ClipboardCheck,
  Send,
  GitCompare,
  ClipboardPlus,
  Warehouse,
  ArrowLeftRight,
  SlidersHorizontal,
  CircleDollarSign,
  BookOpen,
  BookText,
  HandCoins,
  CreditCard,
  RefreshCcw,
  PlusCircle,
  CheckCircle,
  FilePlus,
  FileMinus,
  UserPlus,
  Users2,
  Tags,
  Tag,
  Hash,
  Ruler,
  List,
  PieChart,
  ReceiptIndianRupee,
  IndianRupee,
  Settings2,
  Building2,
  ArrowDownCircle,
  ArrowUpCircle,
  ClipboardPen,
  Layers3,
  UserRound,
  CalendarDays,
  Monitor,
  Percent,
  Bell,
  FileSearch,
  PackageCheck,
  Scale,
  Undo2,
  ListTree,
  Coins,
  StickyNote,
  FileCheck,
  Scissors,
  Plug,
  Banknote,
  UserCheck,
  Navigation,
  Zap,
  Printer,
  ChartNoAxesCombined,
  ScanLine,
  QrCode,
  TrendingUp,
  History,
  MessageSquare,
  Database,
  Briefcase,
} from "lucide-react";

import { TruebillMarkSvg } from "./common/BrandLogo/TruebillLogo";

const APP_CODE = "truebill";

const iconMap = {
  Navigation,
  Banknote,
  UserCheck,
  Zap,
  Printer,
  ChartNoAxesCombined,
  ScanLine,
  QrCode,
  TrendingUp,
  History,
  MessageSquare,
  Database,
  Briefcase,
  LayoutDashboard,
  ShoppingCart,
  Package,
  Calculator,
  ClipboardList,
  Receipt,
  Users,
  Truck,
  BarChart3,
  ChartIcon: BarChart3,
  ReceiptText,
  Landmark,
  Wallet,
  Factory,
  UsersRound,
  Box,
  Boxes,
  Settings,
  X,
  ChevronRight,
  FileText,
  ShoppingBag,
  RotateCcw,
  ClipboardCheck,
  Send,
  GitCompare,
  ClipboardPlus,
  Warehouse,
  ArrowLeftRight,
  SlidersHorizontal,
  CircleDollarSign,
  BookOpen,
  BookText,
  HandCoins,
  CreditCard,
  RefreshCcw,
  PlusCircle,
  CheckCircle,
  FilePlus,
  FileMinus,
  UserPlus,
  Users2,
  Tags,
  Tag,
  Hash,
  Ruler,
  List,
  PieChart,
  ReceiptIndianRupee,
  IndianRupee,
  Settings2,
  Building2,
  ArrowDownCircle,
  ArrowUpCircle,
  ClipboardPen,
  Layers3,
  UserRound,
  CalendarDays,
  Monitor,
  Percent,
  Bell,
  BellIcon: Bell,
  FileSearch,
  PackageCheck,
  Scale,
  Undo2,
  ListTree,
  Coins,
  StickyNote,
  FileCheck,
  Scissors,
  Plug,
};

const getIcon = (iconName) =>
  iconMap[iconName] || LayoutDashboard;

const normalizePath = (path) => {
  const value = String(path ?? "").trim();

  if (!value) {
    return "";
  }

  return value.length > 1
    ? value.replace(/\/+$/, "")
    : value;
};

const isPathActive = (menuPath, currentPath) => {
  if (!menuPath || !currentPath) {
    return false;
  }

  if (menuPath === "/") {
    return currentPath === "/";
  }

  return (
    currentPath === menuPath ||
    currentPath.startsWith(`${menuPath}/`)
  );
};

const getMenuKey = (item, index) =>
  String(
    item._id ||
      item.id ||
      `${item.group || "menu"}:${item.label}:${index}`,
  );

const formatSidebarBackupTime = (value) => {
  if (!value) return "Not taken yet";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not taken yet";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
};

const getMenuItems = (responseData, isDeveloper = false) => {
  const menuGroups = Array.isArray(responseData?.menuGroups)
    ? responseData.menuGroups
    : Array.isArray(responseData?.data?.menuGroups)
      ? responseData.data.menuGroups
      : [];

  const allItems = [...menuGroups]
    .filter(Boolean)
    .sort(
      (a, b) =>
        Number(a.groupOrder ?? 0) -
        Number(b.groupOrder ?? 0),
    )
    .flatMap((group) => {
      const items = Array.isArray(group.items)
        ? group.items
        : [];

      return [...items]
        .filter((item) => item && item.isActive !== false)
        .sort(
          (a, b) =>
            Number(a.order ?? 0) -
            Number(b.order ?? 0),
        )
        .map((item) => {
          const originalChildren = Array.isArray(item.children)
            ? item.children
            : [];

          const children = originalChildren
            .filter(
              (child) =>
                child &&
                child.isActive !== false &&
                String(child.label ?? "").trim() &&
                normalizePath(child.path),
            )
            .map((child) => ({
              ...child,
              label: String(child.label).trim(),
              path: normalizePath(child.path),
              icon: getIcon(child.icon),
            }))
            .sort(
              (a, b) =>
                Number(a.order ?? 0) -
                Number(b.order ?? 0),
            );

          let finalChildren = children;
          if (String(item.label).toLowerCase() === "sales" || String(item.group || "").toLowerCase() === "sales") {
            const extraItems = [];
            if (!children.some((c) => c.path === "/sales/pos")) {
              extraItems.push({
                _id: "pos-billing-menu-item",
                label: "POS Billing",
                path: "/sales/pos",
                icon: ShoppingCart,
                order: 0.5,
              });
            }
            if (!children.some((c) => c.path === "/sales/quick-bill")) {
              extraItems.push({
                _id: "quick-bill-menu-item",
                label: "Quick Bill",
                path: "/sales/quick-bill",
                icon: Zap,
                order: 0.6,
              });
            }
            if (!children.some((c) => c.path === "/sales/recurring-invoices")) {
              extraItems.push({
                _id: "recurring-invoices-menu-item",
                label: "Recurring Invoices",
                path: "/sales/recurring-invoices",
                icon: CalendarDays,
                order: 0.7,
              });
            }
            if (!children.some((c) => c.path === "/sales/price-lists")) {
              extraItems.push({
                _id: "price-lists-menu-item",
                label: "Price Lists",
                path: "/sales/price-lists",
                icon: Tags,
                order: 0.8,
              });
            }
            if (!children.some((c) => c.path === "/sales/payment-reminders")) {
              extraItems.push({
                _id: "payment-reminders-menu-item",
                label: "Overdue Reminders",
                path: "/sales/payment-reminders",
                icon: Bell,
                order: 0.9,
              });
            }
            if (extraItems.length > 0) {
              const invIdx = children.findIndex((c) => c.path === "/sales/invoices");
              if (invIdx !== -1) {
                finalChildren = [
                  ...children.slice(0, invIdx + 1),
                  ...extraItems,
                  ...children.slice(invIdx + 1),
                ];
              } else {
                finalChildren = [...extraItems, ...children];
              }
            }
          }

          if (String(item.label).toLowerCase() === "accounting" || String(item.group || "").toLowerCase() === "accounting") {
            const accExtras = [];
            if (!children.some((c) => c.path === "/accounting/cheques")) {
              accExtras.push({
                _id: "accounting-cheques-menu-item",
                label: "Cheque & PDC Register",
                path: "/accounting/cheques",
                icon: Banknote,
                order: 8.5,
              });
            }
            if (!children.some((c) => c.path === "/accounting/year-closing")) {
              accExtras.push({
                _id: "accounting-year-closing-menu-item",
                label: "Year Closing & Tally",
                path: "/accounting/year-closing",
                icon: Scale,
                order: 9.5,
              });
            }
            if (accExtras.length > 0) {
              finalChildren = [...finalChildren, ...accExtras];
            }
          }

          if (String(item.label).toLowerCase() === "expenses" || String(item.group || "").toLowerCase() === "expenses") {
            if (!children.some((c) => c.path === "/expenses/budgets")) {
              finalChildren = [
                ...finalChildren,
                {
                  _id: "expenses-budgets-menu-item",
                  label: "Budgets & Variance",
                  path: "/expenses/budgets",
                  icon: PieChart,
                  order: 9,
                },
              ];
            }
          }

          if (String(item.label).toLowerCase() === "settings" || String(item.group || "").toLowerCase() === "settings") {
            if (!children.some((c) => c.path === "/settings/db-backup")) {
              finalChildren = [
                ...finalChildren,
                {
                  _id: "settings-db-backup-menu-item",
                  label: "DB Backup & Restore",
                  path: "/settings/db-backup",
                  icon: Database,
                  order: 99,
                },
              ];
            }
          }

          return {
            ...item,
            group: item.group || group.group,
            label: String(item.label ?? "").trim(),
            path: normalizePath(item.path),
            icon: getIcon(item.icon),
            children: finalChildren,
            hadChildren: originalChildren.length > 0 || finalChildren.length > 0,
          };
        });
    })
    .filter((item) => {
      if (!item.label) {
        return false;
      }

      // Do not turn an empty menu container into a navigation link.
      if (item.hadChildren && item.children.length === 0) {
        return false;
      }

      return Boolean(item.path || item.children.length);
    });

  const hasHr = allItems.some(
    (item) =>
      item.path === "/hr/employees" ||
      item.children?.some((c) => c.path === "/hr/employees")
  );

  if (!hasHr) {
    allItems.push({
      _id: "hr-payroll-menu-group",
      group: "hr",
      label: "HR & Payroll",
      path: "",
      icon: UsersRound,
      order: 85,
      children: [
        {
          _id: "hr-employees-menu-item",
          label: "Employees",
          path: "/hr/employees",
          icon: UserCheck,
          order: 1,
        },
        {
          _id: "hr-payroll-menu-item",
          label: "Payroll & Salary Slips",
          path: "/hr/payroll",
          icon: Banknote,
          order: 2,
        },
      ],
      hadChildren: true,
    });
  }

  const hasLogistics = allItems.some(
    (item) =>
      item.path === "/logistics/fleet" ||
      item.children?.some((c) => c.path === "/logistics/fleet")
  );

  if (!hasLogistics) {
    allItems.push({
      _id: "logistics-fleet-menu-group",
      group: "logistics",
      label: "Logistics & Fleet",
      path: "",
      icon: Truck,
      order: 86,
      children: [
        {
          _id: "logistics-fleet-menu-item",
          label: "Live Fleet Tracking",
          path: "/logistics/fleet",
          icon: Navigation,
          order: 1,
        },
        {
          _id: "logistics-drivers-menu-item",
          label: "Drivers",
          path: "/logistics/drivers",
          icon: Users,
          order: 2,
        },
        {
          _id: "logistics-trips-menu-item",
          label: "Dispatch & Trips",
          path: "/logistics/trips",
          icon: Truck,
          order: 3,
        },
      ],
      hadChildren: true,
    });
  }

  const hasAssets = allItems.some(
    (item) =>
      item.path === "/assets/list" ||
      item.children?.some((c) => c.path === "/assets/list")
  );
  if (!hasAssets) {
    allItems.push({
      _id: "fixed-assets-menu-group",
      group: "assets",
      label: "Fixed Assets",
      path: "/assets/list",
      icon: Building2,
      order: 84,
      children: [],
      hadChildren: false,
    });
  }

  if (isDeveloper) {
    const hasDbBackup = allItems.some(
      (item) =>
        item.path === "/developer/backups" ||
        item.children?.some((c) => c.path === "/developer/backups"),
    );
    if (!hasDbBackup) {
      allItems.push({
        _id: "developer-db-backup-menu-item",
        group: "developer",
        label: "DB Backup & Restore",
        path: "/developer/backups",
        icon: Database,
        order: 90,
        children: [],
        hadChildren: false,
      });
    }
  }

  const isSettingsItem = (item) =>
    String(item?.group || "").toLowerCase() === "settings" ||
    String(item?.label || "").toLowerCase() === "settings" ||
    normalizePath(item?.path) === "/settings";

  return allItems.sort((a, b) => {
    const aSet = isSettingsItem(a) ? 1 : 0;
    const bSet = isSettingsItem(b) ? 1 : 0;
    if (aSet !== bSet) return aSet - bSet;
    return 0;
  });
};

function Sidebar({
  collapsed = false,
  mobileOpen = false,
  onMobileClose,
}) {
  const { user } = useAuth();
  const isDeveloper = user?.platformRole === "developer";

  const [openMenu, setOpenMenu] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [backupStatus, setBackupStatus] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();

  const currentPath = useMemo(
    () => normalizePath(location.pathname),
    [location.pathname],
  );

  const loadBackupStatus = useCallback(async () => {
    try {
      const res = await developerBackupApi.getPublicStatus();
      if (res?.data?.success && res?.data?.data) {
        setBackupStatus(res.data.data);
      }
    } catch {
      // silent for non-critical sidebar indicator
    }
  }, []);

  useEffect(() => {
    loadBackupStatus();
    const id = setInterval(loadBackupStatus, 5 * 60 * 1000);
    const onUpdated = () => loadBackupStatus();
    window.addEventListener("truebill:backup-updated", onUpdated);
    return () => {
      clearInterval(id);
      window.removeEventListener("truebill:backup-updated", onUpdated);
    };
  }, [loadBackupStatus]);

  const loadMenu = useCallback(async (isCancelled) => {
    try {
      setMenuLoading(true);

      const response = await api.menu.getMenu(APP_CODE);
      const payload = response?.data;

      if (isCancelled()) {
        return;
      }

      if (
        payload?.success === false ||
        payload?.data?.success === false
      ) {
        throw new Error(
          payload?.message ||
            payload?.data?.message ||
            "Unable to load menu",
        );
      }

      setMenuItems(getMenuItems(payload, isDeveloper));
    } catch (error) {
      if (isCancelled()) {
        return;
      }

      console.error("Failed to load sidebar menu:", error);

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to load menu",
      );

      setMenuItems([]);
    } finally {
      if (!isCancelled()) {
        setMenuLoading(false);
      }
    }
  }, [isDeveloper]);

  useEffect(() => {
    let cancelled = false;

    loadMenu(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [loadMenu]);

  useEffect(() => {
    // Prefer the most specific matching route.
    let activeKey = null;
    let longestMatch = -1;

    menuItems.forEach((item, index) => {
      const paths = [
        item.path,
        ...item.children.map((child) => child.path),
      ];

      paths.forEach((path) => {
        if (
          isPathActive(path, currentPath) &&
          path.length > longestMatch
        ) {
          longestMatch = path.length;
          activeKey = getMenuKey(item, index);
        }
      });
    });

    setOpenMenu(activeKey);
  }, [currentPath, menuItems]);

  const closeMobileSidebar = () => {
    if (window.innerWidth < 768) {
      onMobileClose?.();
    }
  };

  const handleParentClick = (item, key) => {
    if (item.children.length > 0) {
      setOpenMenu((previous) =>
        previous === key ? null : key,
      );

      return;
    }

    if (item.path) {
      navigate(item.path);
    }

    closeMobileSidebar();
  };

  const handleMouseEnter = (item, key) => {
    if (
      collapsed &&
      window.innerWidth >= 768 &&
      item.children.length > 0
    ) {
      setOpenMenu(key);
    }
  };

  const handleMouseLeave = (item) => {
    if (
      collapsed &&
      window.innerWidth >= 768 &&
      item.children.length > 0
    ) {
      setOpenMenu(null);
    }
  };

  const handleChildClick = (child) => {
    if (child.path) {
      navigate(child.path);
    }

    closeMobileSidebar();
  };

  return (
    <aside
      className={`sidebar ${
        collapsed ? "sidebar-collapsed" : ""
      } ${mobileOpen ? "sidebar-mobile-open" : ""}`}
    >
      <div className="sidebar-logo">
        <TruebillMarkSvg size={36} className="logo-svg" />

        <div className="logo-text">
          <span className="logo-main">
            <span className="brand-navy">True</span>
            <span className="brand-cyan">bill</span>
          </span>
          <span className="logo-erp">ERP</span>
        </div>

        <button
          type="button"
          className="sidebar-close-button"
          onClick={onMobileClose}
          aria-label="Close sidebar"
        >
          <X size={20} />
        </button>
      </div>

      <nav
        className="sidebar-menu"
        aria-label="Main navigation"
        aria-busy={menuLoading}
      >
        {menuLoading && menuItems.length === 0 ? (
          <div className="sidebar-loading">
            <RefreshCcw
              size={20}
              className="spin-icon"
            />

            <span>Loading menu...</span>
          </div>
        ) : menuItems.length === 0 ? (
          <div className="sidebar-empty">
            <span>No menus available</span>
          </div>
        ) : (
          menuItems.map((item, index) => {
            const Icon = item.icon;
            const menuKey = getMenuKey(item, index);
            const isOpen = openMenu === menuKey;
            const hasChildren = item.children.length > 0;

            const childIsActive = item.children.some((child) =>
              isPathActive(child.path, currentPath),
            );

            const parentIsActive =
              isPathActive(item.path, currentPath) ||
              childIsActive;

            return (
              <div
                key={menuKey}
                className="sidebar-menu-group"
                onMouseEnter={() =>
                  handleMouseEnter(item, menuKey)
                }
                onMouseLeave={() =>
                  handleMouseLeave(item)
                }
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={
                    hasChildren ? isOpen : undefined
                  }
                  className={`sidebar-item ${
                    parentIsActive
                      ? "sidebar-item-active"
                      : ""
                  } ${isOpen ? "sidebar-item-open" : ""}`}
                  title={collapsed ? item.label : ""}
                  onClick={() =>
                    handleParentClick(item, menuKey)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" ||
                      event.key === " "
                    ) {
                      event.preventDefault();
                      handleParentClick(item, menuKey);
                    }
                  }}
                >
                  <Icon size={19} strokeWidth={1.8} />

                  <span className="sidebar-item-label">
                    {item.label}
                  </span>

                  {hasChildren && (
                    <ChevronRight
                      size={16}
                      className={`sidebar-chevron ${
                        isOpen
                          ? "sidebar-chevron-open"
                          : ""
                      }`}
                    />
                  )}
                </div>

                {hasChildren && (
                  <div
                    className={`sidebar-submenu ${
                      isOpen
                        ? "sidebar-submenu-open"
                        : ""
                    }`}
                  >
                    {item.children.map(
                      (child, childIndex) => {
                        const ChildIcon = child.icon;

                        const childIsCurrent =
                          isPathActive(
                            child.path,
                            currentPath,
                          );

                        return (
                          <div
                            key={
                              child.id ||
                              child._id ||
                              `${child.path}:${childIndex}`
                            }
                            role="button"
                            tabIndex={isOpen ? 0 : -1}
                            className={`sidebar-submenu-item ${
                              childIsCurrent
                                ? "sidebar-submenu-item-active"
                                : ""
                            }`}
                            title={child.label}
                            onClick={() =>
                              handleChildClick(child)
                            }
                            onKeyDown={(event) => {
                              if (
                                event.key === "Enter" ||
                                event.key === " "
                              ) {
                                event.preventDefault();
                                handleChildClick(child);
                              }
                            }}
                          >
                            <ChildIcon
                              size={15}
                              strokeWidth={1.8}
                              className="submenu-icon"
                            />

                            <span>{child.label}</span>
                          </div>
                        );
                      },
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>

      <div
        className={`sidebar-backup-footer ${isDeveloper ? "is-clickable" : ""}`}
        title={
          backupStatus?.lastBackupAt
            ? `Last DB Backup: ${formatSidebarBackupTime(backupStatus.lastBackupAt)} IST (${backupStatus.databasesCount || 0} DBs · Daily ${backupStatus.scheduleTimeIST || "02:00 AM IST"})`
            : `Daily DB Backup scheduled at ${backupStatus?.scheduleTimeIST || "02:00 AM IST"}`
        }
        onClick={
          isDeveloper
            ? () => {
                navigate("/developer/backups");
                closeMobileSidebar();
              }
            : undefined
        }
        role={isDeveloper ? "button" : undefined}
        tabIndex={isDeveloper ? 0 : undefined}
        onKeyDown={
          isDeveloper
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate("/developer/backups");
                  closeMobileSidebar();
                }
              }
            : undefined
        }
      >
        <div className="sidebar-backup-icon">
          <Database size={15} />
          <span
            className={`sidebar-backup-dot ${
              backupStatus?.lastBackupAt ? "ok" : "pending"
            }`}
          />
        </div>
        <div className="sidebar-backup-meta">
          <span className="sidebar-backup-label">Last DB Backup</span>
          <strong className="sidebar-backup-time">
            {backupStatus?.isRunning
              ? "Backing up..."
              : formatSidebarBackupTime(backupStatus?.lastBackupAt)}
          </strong>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;