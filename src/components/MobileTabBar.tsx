// src/components/MobileTabBar.tsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import { Bell, Flame, Home, Search, User } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/deals', label: 'Deals', icon: Flame },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/profile', label: 'Profile', icon: User },
];

export function MobileTabBar() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#F7F8FA]/95 dark:bg-[#0B1020]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#253152]"
    >
      <div className="grid grid-cols-5 h-full max-w-md mx-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center min-h-[44px] min-w-[44px] text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-[#0B1020] dark:text-[#C6FF3D]'
                    : 'text-[#525D73] dark:text-[#94A3B8]'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="mt-0.5 leading-none">{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
