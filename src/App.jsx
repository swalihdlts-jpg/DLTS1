import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import { isAdminUser } from '@/lib/roles';

import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import Transactions from '@/pages/Transactions';
import Messages from '@/pages/Messages';
import CalendarView from '@/pages/CalendarView';
import DailyReport from '@/pages/DailyReport';
import Recurring from '@/pages/Recurring';
import Customers from '@/pages/Customers';
import Services from '@/pages/Services';
import CustomerDetail from '@/pages/CustomerDetail';
import ProfitAnalytics from '@/pages/ProfitAnalytics';
import BankStatements from '@/pages/BankStatements';
import ServicesManager from '@/pages/ServicesManager';
import UserDashboard from '@/pages/UserDashboard';
import CustomerPortal from '@/pages/CustomerPortal';
import VendorPortal from '@/pages/VendorPortal';
import Invoices from '@/pages/Invoices';
import StaffManagement from '@/pages/StaffManagement';
import Vendors from '@/pages/Vendors';
import UserDailyReport from '@/pages/UserDailyReport';
import AccountSettings from '@/pages/AccountSettings';
import LedgerReport from '@/pages/LedgerReport';
import GoogleSheets from '@/pages/GoogleSheets';
import Expenses from '@/pages/Expenses';
import FinalAccounts from '@/pages/FinalAccounts';
import StaffPortal from '@/pages/StaffPortal';
import SupabaseProjects from '@/pages/SupabaseProjects';
import GitHubProjects from '@/pages/GitHubProjects';

// Redirects non-admin users away from admin-only routes
const AdminRoute = ({ element }) => {
  const { user } = useAuth();
  return isAdminUser(user) ? element : <Navigate to="/" replace />;
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, user } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <p className="text-sm text-muted-foreground font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  const isAdmin = isAdminUser(user);
  const isCustomerPortal = user?.role === 'customer_portal';
  const isVendorPortal = user?.role === 'vendor_portal';
  const isStaffPortal = user?.role === 'staff_portal' || user?.role === 'user';
  const isPortal = isCustomerPortal || isVendorPortal || isStaffPortal;
  const homePage = isAdmin ? <Dashboard /> : isCustomerPortal ? <CustomerPortal /> : isVendorPortal ? <VendorPortal /> : isStaffPortal ? <StaffPortal /> : <UserDashboard />;

  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Root: admin → Dashboard, portal users → their portal, staff → UserDashboard */}
        <Route path="/" element={homePage} />
        <Route path="/user-dashboard" element={isPortal || isAdmin ? <Navigate to="/" replace /> : <UserDashboard />} />
        <Route path="/customer-portal" element={isCustomerPortal ? <CustomerPortal /> : <Navigate to="/" replace />} />
        <Route path="/vendor-portal" element={isVendorPortal ? <VendorPortal /> : <Navigate to="/" replace />} />
        <Route path="/staff-portal" element={isStaffPortal ? <StaffPortal /> : <Navigate to="/" replace />} />
        <Route path="/transactions" element={isStaffPortal ? <Navigate to="/" replace /> : isPortal ? <Navigate to="/" replace /> : <Transactions />} />
        {/* Services Manager — accessible by all staff */}
        <Route path="/services-manager" element={isPortal ? <Navigate to="/" replace /> : <ServicesManager />} />
        <Route path="/customer" element={<CustomerDetail />} />
        {/* Admin-only routes */}
        <Route path="/messages" element={isPortal ? <Navigate to="/" replace /> : <Messages />} />
        <Route path="/calendar" element={isPortal ? <Navigate to="/" replace /> : <CalendarView />} />
        <Route path="/daily-report" element={<AdminRoute element={<DailyReport />} />} />
        <Route path="/recurring" element={<AdminRoute element={<Recurring />} />} />
        <Route path="/customers" element={isPortal ? <Navigate to="/" replace /> : <Customers />} />
        <Route path="/services" element={<AdminRoute element={<Services />} />} />
        <Route path="/profit-analytics" element={<AdminRoute element={<ProfitAnalytics />} />} />
        <Route path="/bank-statements" element={<AdminRoute element={<BankStatements />} />} />
        <Route path="/invoices" element={isPortal ? <Navigate to="/" replace /> : <Invoices />} />
        <Route path="/vendors" element={isPortal ? <Navigate to="/" replace /> : <Vendors />} />
        <Route path="/staff" element={<AdminRoute element={<StaffManagement />} />} />
        <Route path="/user-daily-report" element={<UserDailyReport />} />
        <Route path="/account-settings" element={<AccountSettings />} />
        <Route path="/ledger" element={<AdminRoute element={<LedgerReport />} />} />
        <Route path="/expenses" element={isPortal ? <Navigate to="/" replace /> : <Expenses />} />
        <Route path="/final-accounts" element={<AdminRoute element={<FinalAccounts />} />} />
        <Route path="/google-sheets" element={<AdminRoute element={<GoogleSheets />} />} />
        <Route path="/supabase-projects" element={<AdminRoute element={<SupabaseProjects />} />} />
        <Route path="/github-projects" element={<GitHubProjects />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App