import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export const LanguageToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
        language === 'ta'
          ? 'bg-teal-50 border-teal-300 text-teal-800 hover:bg-teal-100 shadow-sm'
          : 'bg-blue-50 border-blue-300 text-blue-800 hover:bg-blue-100 shadow-sm'
      } ${className}`}
      title={language === 'en' ? 'Switch to தமிழ் (Tamil)' : 'Switch to English'}
    >
      <span className="text-sm">🌐</span>
      <span>{language === 'en' ? 'தமிழ்' : 'English'}</span>
    </button>
  );
};

export default LanguageToggle;
