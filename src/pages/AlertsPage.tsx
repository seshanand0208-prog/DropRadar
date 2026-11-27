// src/pages/AlertsPage.tsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, CheckCheck, ExternalLink, Laptop, Pause, Play, Smartphone, Trash2, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { AlertRecord } from '../types';
import { formatInr } from '../shared/verdict';

export function AlertsPage() {
  const { user, authFetch } = useAuth();
  const {
    devices,
    notifications,
    unreadCount,
    permissionState,
    enableDeviceNotifications,
    markAllRead,
  } = useNotifications();
  const queryClient = useQueryClient();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ alerts: AlertRecord[] }>({
    queryKey: ['my-alerts', user?.uid ?? 'guest'],
    enabled: !!user,
    queryFn: async () => {
      const res = await authFetch('/api/alerts');
      if (!res.ok) throw new Error('Failed to load alerts');
      return res.json();
    },
  });

  const togglePause = useMutation({
    mutationFn: async (alert: AlertRecord) => {
      const res = await authFetch(`/api/alerts/${alert.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPaused: !alert.isPaused }),
      });
      if (!res.ok) throw new Error('Update failed');
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-alerts'] }),
  });

  const deleteAlert = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/alerts/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-alerts'] }),
  });

  const simulateDrop = useMutation({
    mutationFn: async (alertId: number) => {
      const res = await authFetch(`/api/alerts/${alertId}/test-drop`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to trigger price drop');
      return json;
    },
    onSuccess: (res) => {
      setStatusMsg(
        `Price drop dispatched to ${devices.length || 1} linked device(s): ${res.productTitle} dropped to ${formatInr(res.newPriceInr)}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['my-alerts'] });
    },
  });

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <Bell className="w-10 h-10 mx-auto text-[#525D73] dark:text-[#C6FF3D]" />
        <h1 className="mt-3 text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">Price Drop Alerts</h1>
        <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8]">
          Sign in to set target prices and receive instant alerts on all your linked devices when prices drop.
        </p>
        <Link
          to="/login?redirect=/alerts"
          className="inline-block mt-6 px-6 py-3 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold"
        >
          Sign In to View Alerts
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            Price Drop Alerts
          </h1>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Synced in real time across {devices.length || 1} linked device{devices.length === 1 ? '' : 's'} with zero delay.
          </p>
        </div>
        <Link
          to="/search"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-semibold whitespace-nowrap shrink-0"
        >
          Track Another Product
        </Link>
      </div>

      {/* Linked Devices Push Sync Card */}
      <section
        aria-label="Linked device notifications"
        className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D] dark:text-[#C6FF3D]">
            <BellRing className="w-4 h-4" />
            <span>Linked Devices Sync ({devices.length || 1} active)</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#525D73] dark:text-[#94A3B8] pt-1">
            {devices.map((dev) => (
              <span key={dev.id} className="inline-flex items-center gap-1.5 text-[#0B1020] dark:text-[#F8FAFC] font-medium">
                {dev.platform === 'mobile-web' ? <Smartphone className="w-3.5 h-3.5" /> : <Laptop className="w-3.5 h-3.5" />}
                <span>{dev.deviceName}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permissionState === 'granted' ? (
            <span className="text-xs font-semibold text-[#15803D] dark:text-[#C6FF3D]">
              Browser Push Enabled
            </span>
          ) : permissionState !== 'unsupported' ? (
            <button
              type="button"
              onClick={() => enableDeviceNotifications()}
              className="px-4 py-2 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-xs font-bold hover:bg-[#b8f329] cursor-pointer whitespace-nowrap"
            >
              Enable Push on This Device
            </button>
          ) : null}
          <Link
            to="/profile"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#253152] text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC]"
          >
            Manage Devices
          </Link>
        </div>
      </section>

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl bg-[#C6FF3D] text-[#0B1020] px-4 py-3 text-xs sm:text-sm font-semibold"
        >
          {statusMsg}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          ))}
        </div>
      ) : !data?.alerts.length ? (
        <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-12 text-center">
          <Bell className="w-9 h-9 mx-auto text-[#525D73] dark:text-[#94A3B8]" />
          <h2 className="mt-3 text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">No price alerts yet</h2>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Open any product page and click Track Price Drop to get instant notifications across your devices.
          </p>
          <Link
            to="/search"
            className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-[#253152] rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden">
          {data.alerts.map((al) => (
            <div key={al.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {al.product && (
                  <Link
                    to={`/product/${al.product.slug}`}
                    className="w-20 h-16 rounded-xl bg-[#F8FAFC] dark:bg-white/95 border border-slate-200 dark:border-[#253152] flex items-center justify-center p-1.5 overflow-hidden shrink-0"
                  >
                    <img
                      src={al.product.imageUrl}
                      alt={al.product.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain object-center rounded-md"
                    />
                  </Link>
                )}
                <div className="min-w-0">
                  <Link
                    to={`/product/${al.product?.slug || ''}`}
                    className="text-sm sm:text-base font-bold text-[#0B1020] dark:text-[#F8FAFC] hover:underline line-clamp-1"
                  >
                    {al.product?.title || `Product #${al.productId}`}
                  </Link>
                  <div className="mt-1 text-xs text-[#525D73] dark:text-[#94A3B8] flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    <span>
                      Current: {al.product ? formatInr(al.product.currentBestInr) : '—'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#15803D] dark:text-[#C6FF3D] font-semibold">
                      {al.alertType === 'any_drop'
                        ? 'Alert on any drop'
                        : `Target: ${al.targetPriceInr ? formatInr(al.targetPriceInr) : '—'}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{al.isPaused ? 'Paused' : 'Active'}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={simulateDrop.isPending}
                  onClick={() => simulateDrop.mutate(al.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-xs font-bold hover:bg-[#b8f329] cursor-pointer disabled:opacity-60"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Test Drop Alert</span>
                </button>
                <button
                  type="button"
                  onClick={() => togglePause.mutate(al)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#253152] text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC] cursor-pointer"
                >
                  {al.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{al.isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteAlert.mutate(al.id)}
                  aria-label="Delete alert"
                  className="p-2 rounded-xl border border-slate-300 dark:border-[#253152] text-[#D93829] dark:text-[#FF6B5E] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Notification Log Across Linked Devices */}
      {notifications.length > 0 && (
        <section aria-label="Recent notifications" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">
              Recent Drop Notifications {unreadCount > 0 ? `(${unreadCount} new)` : ''}
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllRead()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1020] dark:text-[#C6FF3D] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200 dark:divide-[#253152] rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden">
            {notifications.slice(0, 10).map((n) => (
              <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#525D73] dark:text-[#94A3B8]">
                    <span className="font-semibold text-[#0B1020] dark:text-[#F8FAFC]">{n.title}</span>
                    <span>·</span>
                    <span>{new Date(n.sentAt).toLocaleString('en-IN')}</span>
                    {!n.isRead && <span className="text-[#15803D] dark:text-[#C6FF3D] font-bold">· New</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-[#525D73] dark:text-[#94A3B8]">{n.message}</p>
                </div>
                {n.productSlug && (
                  <Link
                    to={`/product/${n.productSlug}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <span>Buy Now</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
