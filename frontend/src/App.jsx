import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import { useAuth } from './context/AuthContext';

// Public Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FeaturesPage from './pages/FeaturesPage';
import SafetyPage from './pages/SafetyPage';
import SupportPage from './pages/SupportPage';

// Customer Pages
import CustomerDashboard from './pages/customer/CustomerDashboard';
import FindServices from './pages/customer/FindServices';
import MyBookings from './pages/customer/MyBookings';
import EmergencyBooking from './pages/customer/EmergencyBooking';

// Worker Pages
import WorkerDashboard from './pages/worker/WorkerDashboard';
import BookingRequests from './pages/worker/BookingRequests';
import ActiveJobs from './pages/worker/ActiveJobs';
import Availability from './pages/worker/Availability';
import Earnings from './pages/worker/Earnings';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageCustomers from './pages/admin/ManageCustomers';
import ManageWorkers from './pages/admin/ManageWorkers';
import ManageServices from './pages/admin/ManageServices';
import ManageBookings from './pages/admin/ManageBookings';

// Protected Route Guard Wrapper
function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to proper role dashboard if unauthorized role attempts access
    if (user.role === 'worker') return <Navigate to="/worker/dashboard" replace />;
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to="/customer/dashboard" replace />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-6 max-w-7xl mx-auto overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-900">
      <Navbar />
      <div className="flex-1">
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/safety" element={<SafetyPage />} />
          <Route path="/support" element={<SupportPage />} />

          {/* Customer Protected Routes */}
          <Route path="/customer/dashboard" element={<ProtectedRoute allowedRoles={['customer']}><CustomerDashboard /></ProtectedRoute>} />
          <Route path="/customer/services" element={<ProtectedRoute allowedRoles={['customer']}><FindServices /></ProtectedRoute>} />
          <Route path="/customer/bookings" element={<ProtectedRoute allowedRoles={['customer']}><MyBookings /></ProtectedRoute>} />
          <Route path="/customer/emergency" element={<ProtectedRoute allowedRoles={['customer']}><EmergencyBooking /></ProtectedRoute>} />
          <Route path="/customer/profile" element={<ProtectedRoute allowedRoles={['customer']}><CustomerDashboard /></ProtectedRoute>} />

          {/* Worker Protected Routes */}
          <Route path="/worker/dashboard" element={<ProtectedRoute allowedRoles={['worker']}><WorkerDashboard /></ProtectedRoute>} />
          <Route path="/worker/requests" element={<ProtectedRoute allowedRoles={['worker']}><BookingRequests /></ProtectedRoute>} />
          <Route path="/worker/jobs" element={<ProtectedRoute allowedRoles={['worker']}><ActiveJobs /></ProtectedRoute>} />
          <Route path="/worker/availability" element={<ProtectedRoute allowedRoles={['worker']}><Availability /></ProtectedRoute>} />
          <Route path="/worker/earnings" element={<ProtectedRoute allowedRoles={['worker']}><Earnings /></ProtectedRoute>} />
          <Route path="/worker/profile" element={<ProtectedRoute allowedRoles={['worker']}><WorkerDashboard /></ProtectedRoute>} />

          {/* Admin Protected Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/customers" element={<ProtectedRoute allowedRoles={['admin']}><ManageCustomers /></ProtectedRoute>} />
          <Route path="/admin/workers" element={<ProtectedRoute allowedRoles={['admin']}><ManageWorkers /></ProtectedRoute>} />
          <Route path="/admin/services" element={<ProtectedRoute allowedRoles={['admin']}><ManageServices /></ProtectedRoute>} />
          <Route path="/admin/bookings" element={<ProtectedRoute allowedRoles={['admin']}><ManageBookings /></ProtectedRoute>} />
          <Route path="/admin/emergencies" element={<ProtectedRoute allowedRoles={['admin']}><ManageBookings /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}
