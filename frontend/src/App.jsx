import { useState } from "react";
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
        </>
    );
}

export default App;
