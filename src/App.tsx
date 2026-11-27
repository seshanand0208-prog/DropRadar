// src/App.tsx
import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { Navbar } from './components/Navbar';
import { MobileTabBar } from './components/MobileTabBar';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/PWAInstallButton';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { AuthPage } from './pages/AuthPage';
import { PlatformsPage } from './pages/PlatformsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AlertsPage } from './pages/AlertsPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { ComparePage } from './pages/ComparePage';
import {
  DealsPage,
  NotFoundPage,
  StaticInfoPage,
} from './pages/PhasePreviewPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <NotificationProvider>
              <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0B1020] text-[#0B1020] dark:text-[#F8FAFC] transition-colors duration-150">
                <Navbar />
                <div className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/platforms" element={<PlatformsPage />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/product/:slug" element={<ProductDetailPage />} />
                    <Route path="/deals" element={<DealsPage />} />
                    <Route path="/compare" element={<ComparePage />} />
                    <Route path="/alerts" element={<AlertsPage />} />
                    <Route path="/watchlist" element={<WatchlistPage />} />
                  <Route path="/login" element={<AuthPage defaultMode="login" />} />
                  <Route path="/signup" element={<AuthPage defaultMode="signup" />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route
                    path="/about"
                    element={
                      <StaticInfoPage
                        title="About DropRadar"
                        body={`DropRadar is an independent price intelligence and drop-alert platform for Indian online shoppers.\n\nWe use official affiliate and product-feed Store Adapters to record historical prices every 6 hours, surface genuine lowest-ever deals, and flag inflated pre-sale MRPs so you never overpay.`}
                      />
                    }
                  />
                  <Route
                    path="/privacy"
                    element={
                      <StaticInfoPage
                        title="Privacy Policy"
                        body={`DropRadar stores only your account profile, alert thresholds, and watchlist preferences in PostgreSQL.\n\nWe never sell browsing history or personal email addresses. Outbound store links include standard affiliate attribution tags disclosed transparently.`}
                      />
                    }
                  />
                  <Route
                    path="/terms"
                    element={
                      <StaticInfoPage
                        title="Terms of Use"
                        body={`Prices, bank card offers, and stock availability on Amazon.in, Flipkart, Myntra, Ajio, Croma, Reliance Digital, Nykaa, and Tata CLiQ change frequently.\n\nAlways confirm the final checkout price and bank offer terms on the retailer's page before purchasing.`}
                      />
                    }
                  />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </div>
              <Footer />
              <MobileTabBar />
              <OfflineIndicator />
              </div>
            </NotificationProvider>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
