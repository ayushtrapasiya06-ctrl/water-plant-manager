import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { MainLayout } from './components/layout/MainLayout';

// Pages
import { LoginPage } from './pages/Login/LoginPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { CustomersPage } from './pages/Customers/CustomersPage';
import { DailyEntriesPage } from './pages/DailyEntries/DailyEntriesPage';
import { DailySummaryPage } from './pages/DailyEntries/DailySummaryPage';
import { PaymentsPage } from './pages/Payments/PaymentsPage';
import { MonthlyRegisterPage } from './pages/MonthlyRegister/MonthlyRegisterPage';
import { MonthEndSummaryPage } from './pages/MonthEndSummary/MonthEndSummaryPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';

// Initialize React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public route */}
              <Route path="/login" element={<LoginPage />} />

              {/* Private routes wrapper */}
              <Route element={<MainLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/dashboard" element={<Navigate to="/" replace />} />
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/entries" element={<DailyEntriesPage />} />
                <Route path="/daily-summary" element={<DailySummaryPage />} />
                <Route path="/payments" element={<PaymentsPage />} />
                <Route path="/register" element={<MonthlyRegisterPage />} />
                <Route path="/summary" element={<MonthEndSummaryPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              {/* Fallback route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
