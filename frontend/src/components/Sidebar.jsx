import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Search, Calendar, AlertTriangle, Star, User,
  Briefcase, CheckCircle2, Clock, DollarSign, Users, ShieldAlert,
  Sliders, Settings, LogOut
} from 'lucide-react';

export default function Sidebar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const role = user.role || 'customer';

  const customerLinks = [
    { to: '/customer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/customer/services', label: 'Find Services', icon: Search },
    { to: '/customer/bookings', label: 'My Bookings', icon: Calendar },
    { to: '/customer/emergency', label: 'Emergency Booking', icon: AlertTriangle, danger: true },
    { to: '/customer/profile', label: 'Profile', icon: User }
  ];

  const workerLinks = [
    { to: '/worker/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/worker/requests', label: 'Booking Requests', icon: Clock },
    { to: '/worker/jobs', label: 'Active Jobs', icon: Briefcase },
    { to: '/worker/availability', label: 'Availability', icon: CheckCircle2 },
    { to: '/worker/earnings', label: 'Earnings', icon: DollarSign },
    { to: '/worker/profile', label: 'Profile', icon: User }
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Analytics Dashboard', icon: LayoutDashboard },
    { to: '/admin/customers', label: 'Manage Customers', icon: Users },
    { to: '/admin/workers', label: 'Manage Workers', icon: Briefcase },
    { to: '/admin/services', label: 'Manage Services', icon: Sliders },
    { to: '/admin/bookings', label: 'Manage Bookings', icon: Calendar },
    { to: '/admin/emergencies', label: 'Emergency Oversight', icon: ShieldAlert, danger: true }
  ];

  const links = role === 'admin' ? adminLinks : role === 'worker' ? workerLinks : customerLinks;

  return (
    <aside className="w-64 bg-white/75 backdrop-blur-xl border-r border-indigo-100 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between hidden md:flex">
      <div className="space-y-6">
        {/* User Card */}
        <div className="p-3.5 bg-gradient-to-br from-indigo-50 to-cyan-50 border border-indigo-100 rounded-2xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center font-bold text-base shadow-md shadow-indigo-500/20">
            {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="overflow-hidden">
            <h4 className="text-sm font-bold text-slate-800 truncate">{user.name}</h4>
            <span className="text-[11px] font-semibold text-violet-600 capitalize block">{user.role} Account</span>
          </div>
        </div>

        {/* Navigation Section */}
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-2 block">
            Navigation Menu
          </span>
          <nav className="space-y-1">
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                      isActive
                        ? link.danger
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/20'
                        : link.danger
                        ? 'text-rose-600 hover:bg-rose-50'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Logout button */}
      <button
        onClick={logout}
        className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition mt-6"
      >
        <LogOut className="w-4 h-4" />
        <span>Sign Out</span>
      </button>
    </aside>
  );
}
