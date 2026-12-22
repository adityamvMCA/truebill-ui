// import { useEffect } from "react";
// import AppRouter from "./app/router/AppRouter";
// import { useAppVersionCheck } from "./hooks/useAppVersionCheck";
// import AppUpdateModal from "./components/common/AppUpdateModal";
// import BiometricLock from "./components/common/BiometricLock";
// import { SubscriptionProvider } from "./context/SubscriptionContext";
// import { registerFcmToken } from "./services/fcmService";
// import "./components/common/biometric.css";

// function App() {
//   const updateInfo = useAppVersionCheck();

//   useEffect(() => {
//     const authToken = localStorage.getItem("token");

//     if (authToken) {
//       registerFcmToken().catch((error) => {
//         console.error("FCM registration failed:", error);
//       });
//     }
//   }, []);

//   return (
//     <SubscriptionProvider>
//       <BiometricLock>
//         <AppRouter />
//       </BiometricLock>

//       <AppUpdateModal updateInfo={updateInfo} />
//     </SubscriptionProvider>
//   );
// }

// export default App;

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import AppRouter from "./app/router/AppRouter";
import { useAppVersionCheck } from "./hooks/useAppVersionCheck";
import AppUpdateModal from "./components/common/AppUpdateModal";
import BiometricLock from "./components/common/BiometricLock";
import RateLimitModal from "./components/common/RateLimitModal/RateLimitModal";
import TrialExpiredModal from "./components/common/TrialExpiredModal/TrialExpiredModal";
import { SubscriptionProvider } from "./context/SubscriptionContext";
import { registerFcmToken } from "./services/fcmService";
import "./components/common/biometric.css";

function App() {
  const updateInfo = useAppVersionCheck();

  useEffect(() => {
    const syncFcm = (force = false) => {
      registerFcmToken({ force }).catch((error) => {
        console.error("FCM registration failed:", error);
      });
    };

    syncFcm();

    const onAuthOrTenantChange = () => syncFcm(true);
    window.addEventListener("authLogin", onAuthOrTenantChange);
    window.addEventListener("tenantUpdated", onAuthOrTenantChange);
    window.addEventListener("storage", onAuthOrTenantChange);

    let appStateHandle = null;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener("appStateChange", ({ isActive }) => {
        if (isActive && localStorage.getItem("token")) {
          syncFcm(false);
        }
      })
        .then((handle) => {
          appStateHandle = handle;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("authLogin", onAuthOrTenantChange);
      window.removeEventListener("tenantUpdated", onAuthOrTenantChange);
      window.removeEventListener("storage", onAuthOrTenantChange);
      appStateHandle?.remove?.();
    };
  }, []);

  return (
    <SubscriptionProvider>
      <BiometricLock>
        <AppRouter />
      </BiometricLock>

      <AppUpdateModal updateInfo={updateInfo} />

      {/* Global 429 "Too many requests" modal */}
      <RateLimitModal />

      {/* Global Trial Expired Modal matching MyBillBook UI */}
      <TrialExpiredModal />
    </SubscriptionProvider>
  );
}

export default App;