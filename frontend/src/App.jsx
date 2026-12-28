import AppRoute from "./routes/AppRoutes";
import OfflinePage from "./components/common/OfflinePage";
import AdminReportAlert from "./components/reports/AdminReportAlert";
import AccountWarningAlert from "./components/reports/AccountWarningAlert";
import PortalConfirm from "./components/common/PortalConfirm";

function App() {
    return (
        <>
            <AdminReportAlert />
            <AccountWarningAlert />
            <PortalConfirm />
            <AppRoute />
            <OfflinePage />
        </>
    );
}

export default App;
