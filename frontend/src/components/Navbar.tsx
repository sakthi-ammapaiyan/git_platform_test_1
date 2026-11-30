import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import { getApiBaseUrl } from '../services/api';
import LanguageToggle from './LanguageToggle';
import { Bell, CheckCheck, X, AlertTriangle } from 'lucide-react';

interface InAppNotification {
  id: string;
  title: string;
  body: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
}

export const Navbar: React.FC = () => {
  const { user, signOutUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);

  const backendUrl = getApiBaseUrl();

  const getToken = () =>
    localStorage.getItem('token') ||
    localStorage.getItem('taskstream_token') ||
    localStorage.getItem('sakthi_seva_auth_token') ||
    localStorage.getItem('taskstream_auth_token');

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const token = getToken();
      if (!token) return;

      const [countRes, listRes] = await Promise.all([
        fetch(`${backendUrl}/notifications/unread-count`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }).then(r => r.ok ? r.json() : null),
        fetch(`${backendUrl}/notifications`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }).then(r => r.ok ? r.json() : [])
      ]);

      if (countRes && typeof countRes.unread_count === 'number') {
        setUnreadCount(countRes.unread_count);
      }
      if (Array.isArray(listRes)) {
        setNotifications(listRes.slice(0, 8));
      }
    } catch (e) {
      // Quiet fail if backend not reachable
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 25000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      const token = getToken();
      if (!token) return;
      await fetch(`${backendUrl}/notifications/read-all`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.warn(e);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    navigate('/login');
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'admin') return '/admin/dashboard';
    if (user.role === 'helpline') return '/helpline/dashboard';
    if (user.role === 'worker') return '/worker/dashboard';
    return '/customer/dashboard';
  };

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <Link to="/" className="flex items-center gap-2.5 text-blue-600 font-extrabold text-xl tracking-tight">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-teal-500 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="bg-gradient-to-r from-blue-700 to-teal-600 bg-clip-text text-transparent">
              {t.appName}
            </span>
          </Link>

          {/* Right Navigation & User Controls */}
          <div className="flex items-center gap-3 sm:gap-4">
            <LanguageToggle />

            {user ? (
              <div className="flex items-center gap-2.5 sm:gap-3">
                {/* Real-time Notification Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifDropdown(!showNotifDropdown);
                      if (!showNotifDropdown && unreadCount > 0) {
                        handleMarkAllRead();
                      }
                    }}
                    className="p-2 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-slate-100 transition relative"
                    title="Notifications"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-4 h-4 bg-rose-600 text-white rounded-full text-[10px] font-extrabold flex items-center justify-center animate-pulse">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Dropdown Panel */}
                  {showNotifDropdown && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 py-3 z-50 animate-scaleUp">
                      <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">
                          In-App Notifications
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-[11px] text-blue-600 hover:underline font-semibold flex items-center gap-1"
                          >
                            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowNotifDropdown(false)}
                            className="text-slate-400 hover:text-slate-600 p-0.5"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400 font-medium">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className={`p-3.5 hover:bg-slate-50 transition text-left space-y-1 ${
                                !n.is_read ? 'bg-blue-50/40' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-xs text-slate-900 leading-snug">
                                  {n.title}
                                </span>
                                {!n.is_read && (
                                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed">
                                {n.body}
                              </p>
                              <span className="text-[10px] text-slate-400 block pt-0.5">
                                {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Role Switcher Shortcut for Admin */}
                {user.role === 'admin' && (
                  <Link
                    to="/helpline/dashboard"
                    className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 transition"
                  >
                    <span>🎧</span> Helpline
                  </Link>
                )}

                <Link
                  to={getDashboardPath()}
                  className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>{user.fullName || user.phoneNumber}</span>
                  <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                    {user.role}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3.5 py-1.5 rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors"
                >
                  {t.logout}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 sm:gap-3">
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 hover:text-blue-600 hover:bg-slate-50 transition-colors"
                >
                  {t.login}
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-teal-600 hover:from-blue-700 hover:to-teal-700 shadow-sm shadow-blue-500/20 transition-all"
                >
                  {t.register}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
