import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  eventMatchesShortcut,
  readTenantPageShortcuts,
} from "../../../utils/pageShortcuts";

export default function PageShortcutListener() {
  const navigate = useNavigate();
  const location = useLocation();
  const [shortcuts, setShortcuts] = useState(() => readTenantPageShortcuts());

  useEffect(() => {
    const refresh = () => setShortcuts(readTenantPageShortcuts());
    refresh();
    window.addEventListener("tenantUpdated", refresh);
    window.addEventListener("tenantChanged", refresh);
    window.addEventListener("userChanged", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("tenantUpdated", refresh);
      window.removeEventListener("tenantChanged", refresh);
      window.removeEventListener("userChanged", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    if (!Array.isArray(shortcuts) || shortcuts.length === 0) return undefined;

    const onKeyDown = (e) => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.target?.dataset?.shortcutRecorder === "1") return;

      const matched = shortcuts.find(
        (item) => item?.route && item?.shortcut && eventMatchesShortcut(e, item.shortcut),
      );
      if (!matched) return;

      e.preventDefault();
      e.stopPropagation();

      if (location.pathname !== matched.route) {
        navigate(matched.route);
        toast.success(`${matched.shortcut} → ${matched.label || matched.route}`, {
          id: "page-shortcut-nav",
          duration: 1400,
        });
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [shortcuts, navigate, location.pathname]);

  return null;
}
