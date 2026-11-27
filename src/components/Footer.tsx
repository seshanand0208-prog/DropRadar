// src/components/Footer.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import { RadarMark } from './RadarMark';

export function Footer() {
  const { theme, toggleTheme } = useTheme();
  const { user, updateProfile } = useAuth();

  const handleThemeToggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    if (user) {
      updateProfile({ themePreference: next }).catch(() => {});
    }
  };

  return (
    <footer className="mt-20 pb-20 md:pb-10 border-t border-slate-200 dark:border-[#253152] bg-white dark:bg-[#0B1020]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-lg text-[#0B1020] dark:text-[#F8FAFC]">
              <RadarMark className="w-6 h-6" />
              <span>DropRadar</span>
            </Link>
            <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8] max-w-md">
              Never overpay again. Independent price comparison, 90-day historical snapshots, and MRP inflation audits for Indian online shoppers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label="Toggle light and dark theme"
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#C6FF3D]" />}
              <span>{theme === 'light' ? 'Midnight Navy' : 'Off-White Light'}</span>
            </button>
            <PWAInstallButton compact />
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-[#253152] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#525D73] dark:text-[#94A3B8]">
          <div>© {new Date().getFullYear()} DropRadar India. Built with transparent store adapter compliance.</div>
          <div className="flex items-center gap-6">
            <Link to="/about" className="hover:text-[#0B1020] dark:hover:text-white transition-colors">About</Link>
            <Link to="/privacy" className="hover:text-[#0B1020] dark:hover:text-white transition-colors">Privacy</Link>
            <Link to="/terms" className="hover:text-[#0B1020] dark:hover:text-white transition-colors">Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
