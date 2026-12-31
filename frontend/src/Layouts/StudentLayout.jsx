import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/common/DashboardNavbar";
import BottomNav from "../components/common/Footer1";
import StudentOnboarding from "../components/common/StudentOnboarding";
const StudentLayout = () => {
  return (
    <>
      <StudentOnboarding />
      <Navbar />

      <main>
        <Outlet />
      </main>
      <BottomNav/>
    </>
  );
};

export default StudentLayout;
