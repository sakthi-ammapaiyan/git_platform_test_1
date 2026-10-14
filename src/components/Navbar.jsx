import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wrench, ShieldAlert, LogOut, User, Menu, X } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSignInNav = (e) => {
    const hasRegistered = localStorage.getItem('taskstream_has_registered') === 'true';
    const registeredUsers = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
    if (!hasRegistered && registeredUsers.length === 0) {
      if (e) e.preventDefault();
      alert('⚠️ Registration Required!\nFirst register on TaskStream, then only login.\n\nOpening registration page now...');
      navigate('/register?must_register=true');
    }
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'worker') return '/worker/dashboard';
    if (user.role === 'admin') return '/admin/dashboard';
    return '/customer/dashboard';
  };

  return (
    <nav className="bg-white/85 backdrop-blur-xl border-b border-indigo-100/80 sticky top-0 z-40 shadow-[0_4px_20px_rgba(79,70,229,0.06)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo */}
          <div className="flex items-center">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 group-hover:scale-105 transition">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <span className="font-extrabold text-xl tracking-tight text-indigo-950">TaskStream</span>
                <span className="text-[10px] uppercase font-bold text-violet-600 block leading-none">Marketplace</span>
              </div>
            </Link>
          </div>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center gap-3">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                  isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600 hover:bg-slate-100'
                }`
              }
            >
              Home
            </NavLink>

            <NavLink
              to="/features"
              className={({ isActive }) =>
                `text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                  isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600 hover:bg-slate-100'
                }`
              }
            >
              Features
            </NavLink>

            <NavLink
              to="/safety"
              className={({ isActive }) =>
                `text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                  isActive ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-emerald-600 hover:bg-slate-100'
                }`
              }
            >
              Safety
            </NavLink>

            <NavLink
              to="/support"
              className={({ isActive }) =>
                `text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                  isActive ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 hover:text-purple-600 hover:bg-slate-100'
                }`
              }
            >
              Support
            </NavLink>

            <NavLink
              to="/customer/emergency"
              className={({ isActive }) =>
                `text-xs font-bold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30 animate-pulse'
                    : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                }`
              }
            >
              <ShieldAlert className="w-4 h-4" /> Emergency Booking
            </NavLink>

            {user ? (
              <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                <Link
                  to={getDashboardPath()}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
                >
                  <User className="w-4 h-4 text-blue-600" />
                  <span>{user.name}</span>
                  <span className="px-2 py-0.5 text-[10px] rounded-md bg-blue-100 text-blue-700 capitalize">{user.role}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                <Link to="/login" onClick={handleSignInNav} className="text-sm font-semibold text-slate-700 hover:text-blue-600 transition px-3 py-2">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary text-xs">
                  Register First
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-4 space-y-2">
          <NavLink
            to="/"
            end
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => `block py-2 px-3 rounded-xl text-xs font-bold ${isActive ? 'bg-blue-600 text-white' : 'text-slate-700'}`}
          >
            Home
          </NavLink>
          <NavLink
            to="/features"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => `block py-2 px-3 rounded-xl text-xs font-bold ${isActive ? 'bg-blue-600 text-white' : 'text-slate-700'}`}
          >
            Features
          </NavLink>
          <NavLink
            to="/safety"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => `block py-2 px-3 rounded-xl text-xs font-bold ${isActive ? 'bg-emerald-600 text-white' : 'text-slate-700'}`}
          >
            Safety
          </NavLink>
          <NavLink
            to="/support"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => `block py-2 px-3 rounded-xl text-xs font-bold ${isActive ? 'bg-purple-600 text-white' : 'text-slate-700'}`}
          >
            Support
          </NavLink>
          <NavLink
            to="/customer/emergency"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => `block py-2 px-3 rounded-xl text-xs font-bold ${isActive ? 'bg-rose-600 text-white' : 'text-rose-600 bg-rose-50'}`}
          >
            🚨 Emergency Booking
          </NavLink>
          {user ? (
            <>
              <Link to={getDashboardPath()} onClick={() => setMobileMenuOpen(false)} className="block py-2 text-blue-600 font-bold">Go to Dashboard ({user.role})</Link>
              <button onClick={handleLogout} className="w-full text-left py-2 text-rose-600 font-medium">Sign Out</button>
            </>
          ) : (
            <div className="pt-2 flex flex-col gap-2 border-t border-slate-100">
              <Link to="/login" onClick={(e) => { setMobileMenuOpen(false); handleSignInNav(e); }} className="btn-secondary w-full text-center">Sign In</Link>
              <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="btn-primary w-full text-center">Register First</Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
