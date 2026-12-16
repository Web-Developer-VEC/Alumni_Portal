import AppRoute from "./routes/AppRoutes";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import OfflinePage from "./components/common/OfflinePage";

function App() {
    return (
        <>
            <AppRoute />
            <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} />
            <OfflinePage />
        </>
    );
}

export default App;