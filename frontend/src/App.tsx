import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import DoctorDashboard from "./pages/doctor/Dashboard";
import MyPage from "./pages/patient/MyPage";
import Messages from "./pages/patient/Messages";
import SharedRecordPage from "./pages/SharedRecord";
import Feed from "./pages/community/Feed";
import Notifications from "./pages/community/Notifications";
import Groups from "./pages/patient/Groups";
import Friends from "./pages/patient/Friends";
import CompanyDashboard from "./pages/company/CompanyDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import PendingApproval from "./pages/PendingApproval";

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-400 animate-pulse">読み込み中...</p>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" /> : <Register />} />
      <Route path="/shared/:token" element={<SharedRecordPage />} />

      {/* Protected: Doctor */}
      {user?.role === "doctor" && (
        <>
          {user.is_approved ? (
            <Route path="/doctor" element={<Layout><DoctorDashboard /></Layout>} />
          ) : (
            <Route path="/pending" element={<PendingApproval />} />
          )}
          <Route path="*" element={<Navigate to={user.is_approved ? "/doctor" : "/pending"} />} />
        </>
      )}

      {/* Protected: Patient */}
      {user?.role === "patient" && (
        <>
          <Route path="/mypage" element={<Layout><MyPage /></Layout>} />
          <Route path="/messages" element={<Layout><Messages /></Layout>} />
          <Route path="/community" element={<Layout><Feed /></Layout>} />
          <Route path="/notifications" element={<Layout><Notifications /></Layout>} />
          <Route path="/groups" element={<Layout><Groups /></Layout>} />
          <Route path="/friends" element={<Layout><Friends /></Layout>} />
          <Route path="/" element={<Navigate to="/mypage" />} />
          <Route path="*" element={<Navigate to="/mypage" />} />
        </>
      )}

      {/* Protected: Company */}
      {user?.role === "company" && (
        <>
          {user.is_approved ? (
            <Route path="/company" element={<Layout><CompanyDashboard /></Layout>} />
          ) : (
            <Route path="/pending" element={<PendingApproval />} />
          )}
          <Route path="*" element={<Navigate to={user.is_approved ? "/company" : "/pending"} />} />
        </>
      )}

      {/* Protected: Admin */}
      {user?.role === "admin" && (
        <>
          <Route path="/admin" element={<Layout><AdminDashboard /></Layout>} />
          <Route path="*" element={<Navigate to="/admin" />} />
        </>
      )}

      {/* Not logged in */}
      {!user && <Route path="*" element={<Navigate to="/login" />} />}
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
