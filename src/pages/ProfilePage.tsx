// src/pages/ProfilePage.tsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, Laptop, LogOut, Moon, Smartphone, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { formatInr } from '../shared/verdict';
import { PWAInstallButton } from '../components/PWAInstallButton';

export function ProfilePage() {
  const { user, loading, signOut, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { devices, permissionState, enableDeviceNotifications, unlinkDevice } = useNotifications();
  const navigate = useNavigate();
  const [copiedRef, setCopiedRef] = useState(false);
  const [saving, setSaving] = useState(false);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-48 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">Your DropRadar Account</h1>
        <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8]">
          Sign in to sync your saved price alerts, watchlist, and lifetime savings across devices.
        </p>
        <Link
          to="/login?redirect=/profile"
          className="inline-block mt-6 px-6 py-3 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold"
        >
          Sign In or Create Account
        </Link>
      </div>
    );
  }

  const handleThemeSelect = async (next: 'light' | 'dark') => {
    setTheme(next);
    setSaving(true);
    try {
      await updateProfile({ themePreference: next });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePref = async (field: 'emailAlertsEnabled' | 'pushAlertsEnabled', value: boolean) => {
    setSaving(true);
    try {
      await updateProfile({ [field]: value });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <div className="text-xs font-medium text-[#525D73] dark:text-[#94A3B8]">
            Signed in as {user.email}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            {user.name}
          </h1>
          {user.referralCode && (
            <div className="mt-2 flex items-center gap-2 text-xs text-[#525D73] dark:text-[#94A3B8]">
              <span>Referral code:</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(user.referralCode!);
                  setCopiedRef(true);
                  setTimeout(() => setCopiedRef(false), 2000);
                }}
                className="inline-flex items-center gap-1 font-mono font-semibold text-[#0B1020] dark:text-[#C6FF3D] cursor-pointer"
              >
                <span>{user.referralCode}</span>
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl border border-slate-300 dark:border-[#253152] text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Savings & Points Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6">
          <div className="text-xs font-medium text-[#525D73] dark:text-[#94A3B8]">Total Money Saved</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-extrabold text-[#15803D] dark:text-[#C6FF3D]">
            {formatInr(user.totalSavedInr)}
          </div>
          <p className="mt-1 text-xs text-[#525D73] dark:text-[#94A3B8]">
            Calculated from triggered target-price drops and verified store deals.
          </p>
        </div>

        <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6">
          <div className="text-xs font-medium text-[#525D73] dark:text-[#94A3B8]">Reward Points</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            {user.rewardPoints.toLocaleString('en-IN')} pts
          </div>
          <p className="mt-1 text-xs text-[#525D73] dark:text-[#94A3B8]">
            Earned by tracking price drops, marking wishlist items, and inviting shoppers.
          </p>
        </div>
      </div>

      {/* Theme & Notification Preferences */}
      <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">Appearance & Notifications</h2>
          {saving && <span className="text-xs text-[#525D73] dark:text-[#94A3B8]">Saving...</span>}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#253152]">
          <div>
            <div className="text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC]">Color Theme</div>
            <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">
              Choose soft off-white light mode or deep midnight-navy dark mode.
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF1F6] dark:bg-[#1B243D]">
            <button
              type="button"
              onClick={() => handleThemeSelect('light')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                theme === 'light'
                  ? 'bg-[#0B1020] text-white'
                  : 'text-[#525D73] dark:text-[#94A3B8]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => handleThemeSelect('dark')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#C6FF3D] text-[#0B1020]'
                  : 'text-[#525D73] dark:text-[#94A3B8]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Midnight Navy</span>
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC]">Email Price Drop Alerts</div>
              <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">
                Receive email digests when tracked products hit your target price.
              </div>
            </div>
            <input
              type="checkbox"
              checked={user.emailAlertsEnabled}
              onChange={(e) => handleTogglePref('emailAlertsEnabled', e.target.checked)}
              className="w-5 h-5 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC]">Web Push Notifications</div>
              <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">
                Instant browser alerts during Big Billion Days & Great Indian Festival flash drops.
              </div>
            </div>
            <input
              type="checkbox"
              checked={user.pushAlertsEnabled}
              onChange={(e) => handleTogglePref('pushAlertsEnabled', e.target.checked)}
              className="w-5 h-5 rounded"
            />
          </label>
        </div>
      </div>

      {/* Linked Devices & Push Sync */}
      <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">Linked Devices</h2>
            <p className="text-xs text-[#525D73] dark:text-[#94A3B8]">
              Price drops on your marked products broadcast in real time to all devices signed into this account.
            </p>
          </div>
          {permissionState !== 'granted' && permissionState !== 'unsupported' && (
            <button
              type="button"
              onClick={() => enableDeviceNotifications()}
              className="px-4 py-2 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Enable Browser Notifications
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#253152]">
          {devices.map((dev) => (
            <div key={dev.id} className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {dev.platform === 'mobile-web' ? (
                  <Smartphone className="w-4 h-4 text-[#0B1020] dark:text-[#C6FF3D] shrink-0" />
                ) : (
                  <Laptop className="w-4 h-4 text-[#0B1020] dark:text-[#C6FF3D] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC] truncate">
                    {dev.deviceName}
                  </div>
                  <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">
                    {dev.notificationsEnabled ? 'Drop alerts active' : 'Muted'} · Last active{' '}
                    {new Date(dev.lastSeenAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => unlinkDevice(dev.id)}
                aria-label={`Unlink ${dev.deviceName}`}
                className="p-2 rounded-lg text-[#525D73] hover:text-[#D93829] dark:text-[#94A3B8] dark:hover:text-[#FF6B5E] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
