// src/components/Navbar.tsx
import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RadarMark } from './RadarMark';

const NAV_LINKS = [
  { to: '/platforms', label: 'Platforms' },
  { to: '/deals', label: 'Deals' },
  { to: '/compare', label: 'Compare' },
  { to: '/alerts', label: 'Alerts' },
  { to: '/watchlist', label: 'Watchlist' },
];

export function Navbar() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#F7F8FA]/90 dark:bg-[#0B1020]/90 backdrop-blur-md border-b border-slate-200 dark:border-[#253152]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0B1020] dark:text-[#F8FAFC] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B1020] dark:focus-visible:outline-[#C6FF3D] rounded-lg"
        >
          <RadarMark className="w-7 h-7 shrink-0" />
          <span>DropRadar</span>
        </Link>

        {/* Zone 2: Concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-[#525D73] dark:text-[#94A3B8]"
        >
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                  isActive
                    ? 'text-[#0B1020] dark:text-[#F8FAFC] border-[#0B1020] dark:border-[#C6FF3D]'
                    : 'border-transparent hover:text-[#0B1020] dark:hover:text-[#F8FAFC]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              <span className="max-w-[120px] truncate">{user.name}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
