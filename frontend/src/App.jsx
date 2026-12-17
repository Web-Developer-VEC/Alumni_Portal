import AppRoute from "./routes/AppRoutes";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import OfflinePage from "./components/common/OfflinePage";
import BrowserNotificationListener from "./components/common/BrowserNotificationListener";

function App() {
    return (
        <>
            <BrowserNotificationListener />
            <AppRoute />
            <ToastContainer position="bottom-right" autoClose={3000} hideProgressBar={false} />
            <OfflinePage />
        </>
    );
}

export default App;