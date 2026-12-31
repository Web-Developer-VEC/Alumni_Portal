import { useState } from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import AppRoute from "./routes/AppRoutes";
import OfflinePage from "./components/common/OfflinePage";
import AdminReportAlert from "./components/reports/AdminReportAlert";
import AccountWarningAlert from "./components/reports/AccountWarningAlert";
import PortalConfirm from "./components/common/PortalConfirm";
import AppUpdateModal from "./components/common/AppUpdateModal";
import BrowserNotificationListener from "./components/common/BrowserNotificationListener";
import InitialBootLoader from "./components/common/InitialBootLoader";

function App() {
    const [booted, setBooted] = useState(false);

    if (!booted) {
        return <InitialBootLoader onComplete={() => setBooted(true)} />;
    }

    return (
        <>
            <BrowserNotificationListener />
            <AppUpdateModal />
            <AdminReportAlert />
            <AccountWarningAlert />
            <PortalConfirm />
            <AppRoute />
            <OfflinePage />
            <ToastContainer position="top-right" autoClose={4000} />
        </>
    );
}

export default App;
