import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Spinner } from "./components/ui";

import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { ForgotPassword } from "./pages/ForgotPassword";
import { CitizenDashboard } from "./pages/CitizenDashboard";
import { Privacy } from "./pages/Privacy";
import { NotFound } from "./pages/NotFound";

// Code-split the heaviest pages (Leaflet maps, Recharts charts) out of the
// main bundle — these three were responsible for most of a 900KB+ initial
// bundle; splitting them keeps the first paint light for every other route.
const SubmitGrievance = lazy(() => import("./pages/SubmitGrievance").then((m) => ({ default: m.SubmitGrievance })));
const GrievanceDetail = lazy(() => import("./pages/GrievanceDetail").then((m) => ({ default: m.GrievanceDetail })));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard").then((m) => ({ default: m.AdminDashboard })));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics").then((m) => ({ default: m.AdminAnalytics })));
const AdminUsers = lazy(() => import("./pages/AdminUsers").then((m) => ({ default: m.AdminUsers })));
const Community = lazy(() => import("./pages/Community").then((m) => ({ default: m.Community })));
const Messages = lazy(() => import("./pages/Messages").then((m) => ({ default: m.Messages })));
const HolidayCalendar = lazy(() => import("./pages/HolidayCalendar").then((m) => ({ default: m.HolidayCalendar })));

function LazyPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Spinner />}>{children}</Suspense>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="privacy" element={<Privacy />} />

          <Route path="dashboard" element={<ProtectedRoute role="citizen"><CitizenDashboard /></ProtectedRoute>} />
          <Route path="community" element={<ProtectedRoute><LazyPage><Community /></LazyPage></ProtectedRoute>} />
          <Route path="messages" element={<ProtectedRoute><LazyPage><Messages /></LazyPage></ProtectedRoute>} />
          <Route path="calendar" element={<LazyPage><HolidayCalendar /></LazyPage>} />
          <Route path="submit" element={<ProtectedRoute role="citizen"><LazyPage><SubmitGrievance /></LazyPage></ProtectedRoute>} />
          <Route path="grievances/:id" element={<ProtectedRoute><LazyPage><GrievanceDetail /></LazyPage></ProtectedRoute>} />

          <Route path="admin" element={<ProtectedRoute role="admin"><LazyPage><AdminDashboard /></LazyPage></ProtectedRoute>} />
          <Route path="admin/analytics" element={<ProtectedRoute role="admin"><LazyPage><AdminAnalytics /></LazyPage></ProtectedRoute>} />
          <Route path="admin/users" element={<ProtectedRoute role="admin"><LazyPage><AdminUsers /></LazyPage></ProtectedRoute>} />

          <Route path="404" element={<NotFound />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
