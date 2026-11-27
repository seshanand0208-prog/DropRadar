// src/context/NotificationContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BellRing, ExternalLink, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { LinkedDeviceRecord, NotificationLogRecord } from '../types';
import { formatInr } from '../shared/verdict';

interface LiveDropToast {
  id: number;
  productSlug: string;
  title: string;
  message: string;
  oldPriceInr: number;
  newPriceInr: number;
}

interface NotificationContextValue {
  notifications: NotificationLogRecord[];
  unreadCount: number;
  devices: LinkedDeviceRecord[];
  permissionState: NotificationPermission | 'unsupported';
  enableDeviceNotifications: () => Promise<boolean>;
  markAllRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshDevices: () => Promise<void>;
  unlinkDevice: (id: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

function getOrCreateDeviceId(): string {
  const key = 'dropradar_device_id';
  try {
    let existing = localStorage.getItem(key);
    if (!existing) {
      existing = `dev_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

function detectDeviceMeta(): { deviceName: string; platform: string } {
  if (typeof navigator === 'undefined') {
    return { deviceName: 'Web Browser', platform: 'web' };
  }
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Mac OS/i.test(ua)
        ? 'macOS'
        : /Windows/i.test(ua)
          ? 'Windows'
          : 'Linux';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua)
        ? 'Safari'
        : /Firefox/i.test(ua)
          ? 'Firefox'
          : 'Browser';

  return {
    deviceName: `${browser} on ${os}`,
    platform: isMobile ? 'mobile-web' : 'desktop-web',
  };
}

async function showNativeBrowserNotification(title: string, body: string, slug: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          data: { url: `/product/${slug}` },
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // ignore if browser blocks background notification in iframe
  }
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, token, authFetch } = useAuth();
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState<NotificationLogRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [devices, setDevices] = useState<LinkedDeviceRecord[]>([]);
  const [activeToasts, setActiveToasts] = useState<LiveDropToast[]>([]);
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );
  const seenIdsRef = useRef<Set<number>>(new Set());

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await authFetch('/api/notifications');
      if (!res.ok) return;
      const data = await res.json();
      const list: NotificationLogRecord[] = data.notifications ?? [];
      setNotifications(list);
      setUnreadCount(data.unreadCount ?? 0);
      for (const n of list) seenIdsRef.current.add(n.id);
    } catch {
      // ignore transient network errors
    }
  }, [user, authFetch]);

  const refreshDevices = useCallback(async () => {
    if (!user) return;
    try {
      const res = await authFetch('/api/devices');
      if (!res.ok) return;
      const data = await res.json();
      setDevices(data.devices ?? []);
    } catch {
      // ignore
    }
  }, [user, authFetch]);

  const registerCurrentDevice = useCallback(
    async (enabledOverride?: boolean) => {
      if (!user) return;
      const deviceId = getOrCreateDeviceId();
      const { deviceName, platform } = detectDeviceMeta();
      const notifEnabled =
        typeof enabledOverride === 'boolean'
          ? enabledOverride
          : typeof window !== 'undefined' && 'Notification' in window
            ? Notification.permission === 'granted' || user.pushAlertsEnabled
            : true;

      try {
        await authFetch('/api/devices/register', {
          method: 'POST',
          body: JSON.stringify({
            deviceId,
            deviceName,
            platform,
            notificationsEnabled: notifEnabled,
          }),
        });
        await refreshDevices();
      } catch {
        // ignore
      }
    },
    [user, authFetch, refreshDevices],
  );

  const enableDeviceNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return false;
    }
    try {
      const perm = await Notification.requestPermission();
      setPermissionState(perm);
      const granted = perm === 'granted';
      await registerCurrentDevice(granted);
      return granted;
    } catch {
      return false;
    }
  }, [registerCurrentDevice]);

  const markAllRead = useCallback(async () => {
    if (!user) return;
    try {
      await authFetch('/api/notifications/read', { method: 'POST' });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  }, [user, authFetch]);

  const unlinkDevice = useCallback(
    async (id: number) => {
      if (!user) return;
      const res = await authFetch(`/api/devices/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setDevices((prev) => prev.filter((d) => d.id !== id));
      }
    },
    [user, authFetch],
  );

  // Register device and load initial notifications on sign in
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setDevices([]);
      setActiveToasts([]);
      seenIdsRef.current.clear();
      return;
    }
    registerCurrentDevice();
    refreshNotifications();
  }, [user, registerCurrentDevice, refreshNotifications]);

  // Real-time authenticated SSE stream for instant zero-lag multi-device price drop alerts
  useEffect(() => {
    if (!user || !token) return;

    const controller = new AbortController();
    let reconnectTimer: number | null = null;
    let active = true;

    const connectStream = async () => {
      try {
        const res = await authFetch('/api/notifications/stream', {
          signal: controller.signal,
          headers: { Accept: 'text/event-stream' },
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (active) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            if (!frame.includes('event: price_drop')) continue;
            const dataLine = frame
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!dataLine) continue;

            try {
              const payload: LiveDropToast = JSON.parse(dataLine.slice(5).trim());
              if (seenIdsRef.current.has(payload.id)) continue;
              seenIdsRef.current.add(payload.id);

              setActiveToasts((prev) => [payload, ...prev].slice(0, 3));
              setUnreadCount((c) => c + 1);
              showNativeBrowserNotification(payload.title, payload.message, payload.productSlug);
              refreshNotifications();

              queryClient.invalidateQueries({ queryKey: ['my-alerts'] });
              queryClient.invalidateQueries({ queryKey: ['product-detail', payload.productSlug] });
              queryClient.invalidateQueries({ queryKey: ['home-feed'] });

              window.setTimeout(() => {
                setActiveToasts((prev) => prev.filter((t) => t.id !== payload.id));
              }, 9000);
            } catch {
              // ignore malformed SSE frame
            }
          }
        }
      } catch {
        // reconnect smoothly on transient disconnect
      }

      if (active && !controller.signal.aborted) {
        reconnectTimer = window.setTimeout(connectStream, 4000);
      }
    };

    connectStream();

    return () => {
      active = false;
      controller.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
    };
  }, [user, token, authFetch, refreshNotifications, queryClient]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        devices,
        permissionState,
        enableDeviceNotifications,
        markAllRead,
        refreshNotifications,
        refreshDevices,
        unlinkDevice,
      }}
    >
      {children}

      {/* Real-Time Multi-Device Price Drop Toast Stack */}
      {activeToasts.length > 0 && (
        <div
          aria-live="assertive"
          className="fixed top-18 right-4 z-50 flex flex-col gap-3 w-[calc(100vw-2rem)] max-w-sm"
        >
          {activeToasts.map((toast) => (
            <div
              key={toast.id}
              className="rounded-[20px] bg-[#0B1020] text-[#F8FAFC] border border-[#C6FF3D]/60 p-4 shadow-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#C6FF3D]">
                  <BellRing className="w-4 h-4 shrink-0" />
                  <span>Linked Device Drop Alert</span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => setActiveToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-1.5 text-sm font-bold line-clamp-1">{toast.title}</div>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">{toast.message}</p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="font-mono tabular-nums text-xs">
                  <span className="line-through text-[#94A3B8] mr-2">{formatInr(toast.oldPriceInr)}</span>
                  <span className="font-bold text-[#C6FF3D]">{formatInr(toast.newPriceInr)}</span>
                </div>
                <Link
                  to={`/product/${toast.productSlug}`}
                  onClick={() => setActiveToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C6FF3D] text-[#0B1020] text-xs font-bold"
                >
                  <span>Buy Now</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
