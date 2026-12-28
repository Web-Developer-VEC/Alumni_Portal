import AppRoute from "./routes/AppRoutes";
import OfflinePage from "./components/common/OfflinePage";
import AdminReportAlert from "./components/reports/AdminReportAlert";
import AccountWarningAlert from "./components/reports/AccountWarningAlert";
import PortalConfirm from "./components/common/PortalConfirm";
import AppUpdateModal from "./components/common/AppUpdateModal";
import BrowserNotificationListener from "./components/common/BrowserNotificationListener";

function App() {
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
