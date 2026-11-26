import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export const VerifyOtpPage: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // OTP verification has been removed from Sakthi Seva. Redirect to login.
    navigate('/login', { replace: true });
  }, [navigate]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="text-center space-y-2">
        <p className="text-sm font-semibold text-slate-600">Redirecting to login...</p>
      </div>
    </div>
  );
};

export default VerifyOtpPage;
