import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import RouteLoader from './components/feedback/RouteLoader';

// Lazy Loaded Auth Pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const StudentSelfRegistrationPage = lazy(() => import('./pages/auth/StudentSelfRegistrationPage'));
const StaffInvitationAcceptancePage = lazy(() => import('./pages/auth/StaffInvitationAcceptancePage'));

// Lazy Loaded Core Application Modules
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const UserManagementPage = lazy(() => import('./pages/admin/UserManagementPage'));
const UserRightsPage = lazy(() => import('./pages/admin/UserRightsPage'));
const AdminSecurityDashboardPage = lazy(() => import('./pages/admin/AdminSecurityDashboardPage'));
const SessionManagementPage = lazy(() => import('./pages/admin/SessionManagementPage'));
const MastersPage = lazy(() => import('./pages/masters/MastersPage'));
const CalendarPage = lazy(() => import('./pages/calendar/CalendarPage'));
const StudentRegistrationPage = lazy(() => import('./pages/students/StudentRegistrationPage'));
const BulkImportWizardPage = lazy(() => import('./pages/students/BulkImportWizardPage'));
const MLODPage = lazy(() => import('./pages/leaves/MLODPage'));
const LongAbsentPage = lazy(() => import('./pages/leaves/LongAbsentPage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));
const BoostUpApprovalPage = lazy(() => import('./pages/approvals/BoostUpApprovalPage'));
const FeatureSettingsPage = lazy(() => import('./pages/admin/FeatureSettingsPage'));
const SystemHealthDashboardPage = lazy(() => import('./pages/admin/SystemHealthDashboardPage'));
const AnalyticsDashboardPage = lazy(() => import('./pages/analytics/AnalyticsDashboardPage'));
const AtRiskStudentsPage = lazy(() => import('./pages/analytics/AtRiskStudentsPage'));
const StudentProfile360Page = lazy(() => import('./pages/profile/StudentProfile360Page'));
const NotificationTemplatesPage = lazy(() => import('./pages/admin/NotificationTemplatesPage'));
const ScheduledReportsPage = lazy(() => import('./pages/schedules/ScheduledReportsPage'));
const WorkflowApprovalsPage = lazy(() => import('./pages/approvals/WorkflowApprovalsPage'));
const SubstituteAssignmentPage = lazy(() => import('./pages/admin/SubstituteAssignmentPage'));
const StudentPortalPage = lazy(() => import('./pages/portal/StudentPortalPage'));
const AdminOnboardingChecklistPage = lazy(() => import('./pages/admin/AdminOnboardingChecklistPage'));
const MessagingCenterPage = lazy(() => import('./pages/messaging/MessagingCenterPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteLoader />}>
                <Routes>
                  {/* Public Auth Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/register/student" element={<StudentSelfRegistrationPage />} />
                  <Route path="/invitation/accept" element={<StaffInvitationAcceptancePage />} />

                  {/* Protected Application Routes inside AppShell */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/" element={<DashboardPage />} />
                      <Route path="/attendance" element={<DashboardPage />} />
                      <Route path="/admin/users" element={<UserManagementPage />} />
                      <Route path="/admin/user-rights" element={<UserRightsPage />} />
                      <Route path="/admin/security" element={<AdminSecurityDashboardPage />} />
                      <Route path="/settings/sessions" element={<SessionManagementPage />} />
                      <Route path="/admin/onboarding" element={<AdminOnboardingChecklistPage />} />
                      <Route path="/masters" element={<MastersPage />} />
                      <Route path="/calendar" element={<CalendarPage />} />
                      <Route path="/students/registration" element={<StudentRegistrationPage />} />
                      <Route path="/bulk-operations" element={<BulkImportWizardPage />} />
                      <Route path="/leaves/mlod" element={<MLODPage />} />
                      <Route path="/leaves/long-absent" element={<LongAbsentPage />} />
                      <Route path="/reports/daily" element={<ReportsPage />} />
                      <Route path="/reports/monthly" element={<ReportsPage />} />
                      <Route path="/reports/semester" element={<ReportsPage />} />
                      <Route path="/reports/boost-up" element={<ReportsPage />} />
                      <Route path="/reports" element={<ReportsPage />} />
                      <Route path="/approvals/boost-up" element={<BoostUpApprovalPage />} />
                      <Route path="/admin/feature-settings" element={<FeatureSettingsPage />} />
                      <Route path="/admin/features" element={<FeatureSettingsPage />} />
                      <Route path="/admin/system-health" element={<SystemHealthDashboardPage />} />
                      <Route path="/system-health" element={<SystemHealthDashboardPage />} />
                      <Route path="/analytics" element={<AnalyticsDashboardPage />} />
                      <Route path="/analytics/at-risk" element={<AtRiskStudentsPage />} />
                      <Route path="/students/profile-360/:id" element={<StudentProfile360Page />} />
                      <Route path="/notifications" element={<NotificationTemplatesPage />} />
                      <Route path="/schedules/reports" element={<ScheduledReportsPage />} />
                      <Route path="/approvals/workflows" element={<WorkflowApprovalsPage />} />
                      <Route path="/admin/substitutes" element={<SubstituteAssignmentPage />} />
                      <Route path="/portal" element={<StudentPortalPage />} />
                      <Route path="/messages" element={<MessagingCenterPage />} />

                      {/* Fallback for other routes */}
                      <Route
                        path="*"
                        element={
                          <div className="p-8 text-center text-[#81747A] dark:text-[#a89aa1]">
                            <h2 className="text-xl font-bold text-[#292126] dark:text-white mb-2">Module Active</h2>
                            <p className="text-sm">Please select a module from the navigation sidebar or menu.</p>
                          </div>
                        }
                      />
                    </Route>
                  </Route>

                  {/* Redirect any other route to login */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
