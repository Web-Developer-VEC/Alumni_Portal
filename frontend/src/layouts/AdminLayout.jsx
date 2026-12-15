import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/common/DashboardNavbar";
import BottomNav from "../components/common/Footer1";
const AdminLayout = () => {
  return (
    <div style={{ background: "#ffffff", minHeight: "100vh", display: "flow-root", fontFamily: '"Poppins", sans-serif' }}>
      <Navbar />

      <main>
        <Outlet />
      </main>
      <BottomNav/>
    </div>
  );
};

export default AdminLayout;