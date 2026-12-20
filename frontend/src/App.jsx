import AppRoute from "./routes/AppRoutes";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import OfflinePage from "./components/common/OfflinePage";
import BrowserNotificationListener from "./components/common/BrowserNotificationListener";
import AdminReportAlert from "./components/reports/AdminReportAlert";
import AccountWarningAlert from "./components/reports/AccountWarningAlert";
import PortalConfirm from "./components/common/PortalConfirm";

function App() {
    return (
        <>
            <BrowserNotificationListener />
            <AdminReportAlert />
            <AccountWarningAlert />
            <PortalConfirm />
            <AppRoute />
            <ToastContainer position="bottom-right" autoClose={3000} hideProgressBar={false} />
            <OfflinePage />
        </>
    );
}

export default App;
