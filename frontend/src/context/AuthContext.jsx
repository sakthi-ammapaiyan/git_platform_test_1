import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('taskstream_token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.user);
          } else {
            logout();
          }
        } catch (err) {
          console.warn('Session restoration warning:', err.message);
          // Demo mode fallback user recovery
          const storedUser = localStorage.getItem('taskstream_user');
          if (storedUser) {
            setUser(JSON.parse(storedUser));
          } else {
            logout();
          }
        }
      }
      setLoading(false);
    };

    fetchUser();
  }, [token]);

  const login = async (mobile, password, role = 'customer', name = '', skills = []) => {
    try {
      const res = await api.post('/auth/login', { mobile, password, role, name, skills });
      if (res.data && res.data.success) {
        const { token: newToken, user: userData } = res.data;
        localStorage.setItem('taskstream_token', newToken);
        localStorage.setItem('taskstream_user', JSON.stringify(userData));
        setToken(newToken);
        setUser(userData);
        return { success: true, role: userData.role };
      }
      return { success: false, message: res.data?.message || 'Login failed.' };
    } catch (err) {
      if (err.response && err.response.data && err.response.data.message) {
        return { success: false, message: err.response.data.message };
      }

      // Offline prototype fallback: Check registered accounts and default demo users
      const defaultDemoUsers = [
        { id: 'usr_9876543210', name: 'Sakthi Customer', mobile: '9876543210', password: '123456', role: 'customer', skills: [] },
        { id: 'usr_9876543211', name: 'Robert Miller', mobile: '9876543211', password: '123456', role: 'worker', skills: ['Plumber'] },
        { id: 'usr_9876543212', name: 'David Smith', mobile: '9876543212', password: '123456', role: 'worker', skills: ['Electrician'] },
        { id: 'usr_9999999999', name: 'System Administrator', mobile: '9999999999', password: 'admin123', role: 'admin', skills: [] }
      ];

      const registeredUsers = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
      const allUsers = [...registeredUsers, ...defaultDemoUsers];
      const matched = allUsers.find(u => u.mobile === mobile);

      if (!matched) {
        return {
          success: false,
          message: `Account not registered with mobile number +91 ${mobile}. Please register on the platform first.`
        };
      }

      if (matched.password && matched.password !== password) {
        return {
          success: false,
          message: 'Incorrect password. Please verify and try again.'
        };
      }

      const activeUser = {
        id: matched.id || `usr_${mobile}`,
        name: matched.name || name || 'TaskStream User',
        mobile: matched.mobile,
        role: matched.role || role,
        skills: matched.skills || skills || []
      };

      const demoToken = `token_${Date.now()}`;
      localStorage.setItem('taskstream_token', demoToken);
      localStorage.setItem('taskstream_user', JSON.stringify(activeUser));
      setToken(demoToken);
      setUser(activeUser);
      return { success: true, role: activeUser.role };
    }
  };

  const register = async (name, mobile, password, role, skills = [], location = '') => {
    try {
      const res = await api.post('/auth/register', { name, mobile, password, role, skills, location });
      if (res.data && res.data.success) {
        localStorage.setItem('taskstream_has_registered', 'true');
        localStorage.setItem('taskstream_last_registered_mobile', mobile);
        return {
          success: true,
          message: 'Registration successful! Please login with your password.',
          role,
          mobile
        };
      }
      return { success: false, message: res.data?.message || 'Registration failed.' };
    } catch (err) {
      if (err.response && err.response.data && err.response.data.message) {
        return { success: false, message: err.response.data.message };
      }

      // Offline prototype fallback: save user to registered list
      const registeredUsers = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
      const existing = registeredUsers.find(u => u.mobile === mobile);
      if (existing) {
        localStorage.setItem('taskstream_has_registered', 'true');
        localStorage.setItem('taskstream_last_registered_mobile', mobile);
        return {
          success: false,
          message: `Mobile number +91 ${mobile} is already registered. Please proceed to login.`
        };
      }

      const newUser = {
        id: `usr_${mobile}`,
        name,
        mobile,
        password,
        role,
        skills,
        location,
        status: 'Active'
      };
      registeredUsers.push(newUser);
      localStorage.setItem('taskstream_registered_users', JSON.stringify(registeredUsers));
      localStorage.setItem('taskstream_has_registered', 'true');
      localStorage.setItem('taskstream_last_registered_mobile', mobile);

      return {
        success: true,
        message: 'Registration successful! Please login with your password.',
        role,
        mobile
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('taskstream_token');
    localStorage.removeItem('taskstream_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
