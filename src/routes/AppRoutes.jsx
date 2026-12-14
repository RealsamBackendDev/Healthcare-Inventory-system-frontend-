import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import PublicRoute from './PublicRoute.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';
import InventoryPage from '../features/inventory/InventoryPage.jsx';
import DrugsPage from '../features/drugs/DrugsPage.jsx';
import ReceivingPage from '../features/receiving/ReceivingPage.jsx';
import DispensingPage from '../features/dispensing/DispensingPage.jsx';
import AdjustmentsPage from '../features/adjustments/AdjustmentsPage.jsx';
import StockCountPage from '../features/adjustments/StockCountPage.jsx';
import RequisitionsPage from '../features/requisitions/RequisitionsPage.jsx';
import ExpiryPage from '../features/expiry/ExpiryPage.jsx';
import ReportsPage from '../features/reports/ReportsPage.jsx';
import UsersPage from '../features/users/UsersPage.jsx';
import AuditPage from '../features/users/AuditPage.jsx';
import SettingsPage from '../features/settings/SettingsPage.jsx';
import ProfilePage from '../features/auth/ProfilePage.jsx';
import LgOverviewPage from '../features/lg/LgOverviewPage.jsx';
import LgWarehousePage from '../features/lg/LgWarehousePage.jsx';
import LgRequestsPage from '../features/lg/LgRequestsPage.jsx';
import LgDispatchesPage from '../features/lg/LgDispatchesPage.jsx';
import LgReportsPage from '../features/lg/LgReportsPage.jsx';
import LgConsolidationsPage from '../features/lg/LgConsolidationsPage.jsx';
import LgOrdersPage from '../features/lg/LgOrdersPage.jsx';
import LgTransfersPage from '../features/lg/LgTransfersPage.jsx';
import LgCentresPage from '../features/lg/LgCentresPage.jsx';
import LgUsersPage from '../features/lg/LgUsersPage.jsx';
import LgAuditPage from '../features/lg/LgAuditPage.jsx';
import LgDrugsPage from '../features/lg/LgDrugsPage.jsx';
import VendorsPage from '../features/vendors/VendorsPage.jsx';
import VendorRequestsPage from '../features/vendors/VendorRequestsPage.jsx';
import VendorStockPage from '../features/vendor-portal/VendorStockPage.jsx';
import VendorPortalRequestsPage from '../features/vendor-portal/VendorRequestsPage.jsx';
import VendorGrnsPage from '../features/vendor-portal/VendorGrnsPage.jsx';
import VendorGrnNewPage from '../features/vendor-portal/VendorGrnNewPage.jsx';
import VendorGrnDetailPage from '../features/vendor-portal/VendorGrnDetailPage.jsx';
import VendorDrugsPage from '../features/vendor-portal/VendorDrugsPage.jsx';
import VendorInvoicesPage from '../features/vendor-portal/VendorInvoicesPage.jsx';
import VendorInvoiceNewPage from '../features/vendor-portal/VendorInvoiceNewPage.jsx';
import VendorInvoiceDetailPage from '../features/vendor-portal/VendorInvoiceDetailPage.jsx';
import VendorBalancesPage from '../features/vendor-portal/VendorBalancesPage.jsx';
import VendorDispatchPage from '../features/vendor-portal/VendorDispatchPage.jsx';
import VendorReportsPage from '../features/vendor-portal/VendorReportsPage.jsx';
import VendorReturnsPage from '../features/vendor-portal/VendorReturnsPage.jsx';
import VendorRfqsPage from '../features/vendor-portal/VendorRfqsPage.jsx';
import LgVendorReturnsPage from '../features/lg/LgVendorReturnsPage.jsx';
import LgPurchaseOrdersPage from '../features/lg/LgPurchaseOrdersPage.jsx';
import LgDiscrepancyCasesPage from '../features/lg/LgDiscrepancyCasesPage.jsx';
import LgVendorPerformancePage from '../features/lg/LgVendorPerformancePage.jsx';
import LgRfqPage from '../features/lg/LgRfqPage.jsx';
import LgDirectPurchasesPage from '../features/lg/LgDirectPurchasesPage.jsx';
import LgProcurementControlsPage from '../features/lg/LgProcurementControlsPage.jsx';
import LgFacilityAccountsPage from '../features/lg/LgFacilityAccountsPage.jsx';
import StateOverviewPage from '../features/state/StateOverviewPage.jsx';
import StateLgComparisonPage from '../features/state/StateLgComparisonPage.jsx'
import StateShortagesPage from '../features/state/StateShortagesPage.jsx'
import StateConsumptionPage from '../features/state/StateConsumptionPage.jsx'
import StateFulfilmentPage from '../features/state/StateFulfilmentPage.jsx';
import StateExpiryPage from '../features/state/StateExpiryPage.jsx';
import StateExcessPage from '../features/state/StateExcessPage.jsx';
import StateDataQualityPage from '../features/state/StateDataQualityPage.jsx';
import StateForecastPage from '../features/state/StateForecastPage.jsx';
import StateAdvicePage from '../features/state/StateAdvicePage.jsx';
import StateAlertsPage from '../features/state/StateAlertsPage.jsx';
import StateCoordinationPage from '../features/state/StateCoordinationPage.jsx';
import StateScenariosPage from '../features/state/StateScenariosPage.jsx';
import StateGovernancePage from '../features/state/StateGovernancePage.jsx';
import StateReportsPage from '../features/state/StateReportsPage.jsx';
import StateDrilldownPage from '../features/state/StateDrilldownPage.jsx';
import StatePilotPage from '../features/state/StatePilotPage.jsx';
import StateDrugPage from '../features/state/StateDrugPage.jsx';
import LgCoordinationPage from '../features/lg/LgCoordinationPage.jsx';
import FacilityAccountPage from '../features/account/FacilityAccountPage.jsx';
import TransferRequestsPage from '../features/transfers/TransferRequestsPage.jsx';
import DamagePage from '../features/damage/DamagePage.jsx';
import FacilityReturnsPage from '../features/returns/FacilityReturnsPage.jsx';
import DeliveriesPage from '../features/deliveries/DeliveriesPage.jsx';
import DeliveryNotePage from '../features/deliveries/DeliveryNotePage.jsx';
import ChangePasswordPage from '../features/auth/ChangePasswordPage.jsx';
import ComingSoon from '../components/common/ComingSoon.jsx';
import NotFound from '../components/common/NotFound.jsx';
import { allNavigationItems } from '../utils/navigation.js';

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      <Route element={<ProtectedRoute />}>
        <Route path="/lg" element={<LgOverviewPage />} />
        <Route path="/lg/warehouse" element={<LgWarehousePage />} />
        <Route path="/lg/requests" element={<LgRequestsPage />} />
        <Route path="/lg/dispatches" element={<LgDispatchesPage />} />
        <Route path="/lg/reports" element={<LgReportsPage />} />
        <Route path="/lg/consolidations" element={<LgConsolidationsPage />} />
        <Route path="/lg/orders" element={<LgOrdersPage />} />
        <Route path="/lg/transfers" element={<LgTransfersPage />} />
        <Route path="/lg/centres" element={<LgCentresPage />} />
        <Route path="/lg/users" element={<LgUsersPage />} />
        <Route path="/lg/audit" element={<LgAuditPage />} />
        <Route path="/lg/drugs" element={<LgDrugsPage />} />
        <Route path="/lg/vendors" element={<VendorsPage />} />
        <Route path="/lg/vendor-requests" element={<VendorRequestsPage />} />
        <Route path="/lg/vendor-returns" element={<LgVendorReturnsPage />} />
        <Route path="/lg/purchase-orders" element={<LgPurchaseOrdersPage />} />
        <Route path="/lg/discrepancy-cases" element={<LgDiscrepancyCasesPage />} />
        <Route path="/lg/vendor-performance" element={<LgVendorPerformancePage />} />
        <Route path="/lg/rfqs" element={<LgRfqPage />} />
        <Route path="/lg/direct-purchases" element={<LgDirectPurchasesPage />} />
        <Route path="/lg/papers" element={<LgProcurementControlsPage />} />
        <Route path="/lg/facility-accounts" element={<LgFacilityAccountsPage />} />
        <Route path="/lg/state-overview" element={<StateOverviewPage />} />
        <Route path="/lg/state-comparison" element={<StateLgComparisonPage />} />
        <Route path="/lg/state-shortages" element={<StateShortagesPage />} />
        <Route path="/lg/state-consumption" element={<StateConsumptionPage />} />
        <Route path="/lg/state-fulfilment" element={<StateFulfilmentPage />} />
        <Route path="/lg/state-expiry" element={<StateExpiryPage />} />
        <Route path="/lg/state-excess" element={<StateExcessPage />} />
        <Route path="/lg/state-data-quality" element={<StateDataQualityPage />} />
        <Route path="/lg/state-forecast" element={<StateForecastPage />} />
        <Route path="/lg/state-advice" element={<StateAdvicePage />} />
        <Route path="/lg/state-alerts" element={<StateAlertsPage />} />
        <Route path="/lg/state-coordination" element={<StateCoordinationPage />} />
        <Route path="/lg/state-scenarios" element={<StateScenariosPage />} />
        <Route path="/lg/state-governance" element={<StateGovernancePage />} />
        <Route path="/lg/state-reports" element={<StateReportsPage />} />
        <Route path="/lg/state-drilldown" element={<StateDrilldownPage />} />
        <Route path="/lg/state-pilot" element={<StatePilotPage />} />
        <Route path="/lg/state-drugs" element={<StateDrugPage />} />
        <Route path="/lg/coordination" element={<LgCoordinationPage />} />
        <Route path="/vendor" element={<VendorStockPage />} />
        <Route path="/vendor/requests" element={<VendorPortalRequestsPage />} />
        <Route path="/vendor/rfqs" element={<VendorRfqsPage />} />
        <Route path="/vendor/grn" element={<VendorGrnsPage />} />
        <Route path="/vendor/grn/new" element={<VendorGrnNewPage />} />
        <Route path="/vendor/grn/:grnId" element={<VendorGrnDetailPage />} />
        <Route path="/vendor/drugs" element={<VendorDrugsPage />} />
        <Route path="/vendor/invoices" element={<VendorInvoicesPage />} />
        <Route path="/vendor/invoices/new" element={<VendorInvoiceNewPage />} />
        <Route path="/vendor/invoices/:invoiceId" element={<VendorInvoiceDetailPage />} />
        <Route path="/vendor/balances" element={<VendorBalancesPage />} />
        <Route path="/vendor/dispatch" element={<VendorDispatchPage />} />
        <Route path="/vendor/returns" element={<VendorReturnsPage />} />
        <Route path="/vendor/reports" element={<VendorReportsPage />} />
        <Route path="/deliveries/:dispatchId/note" element={<DeliveryNotePage />} />
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/inventory" replace />} />
          <Route path="/dashboard" element={<Navigate to="/inventory" replace />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/drugs" element={<DrugsPage />} />
          <Route path="/receiving" element={<ReceivingPage />} />
          <Route path="/dispensing" element={<DispensingPage />} />
          <Route path="/adjustments" element={<AdjustmentsPage />} />
          <Route path="/adjustments/stock-count" element={<StockCountPage />} />
          <Route path="/requisitions" element={<RequisitionsPage />} />
          <Route path="/deliveries" element={<DeliveriesPage />} />
          <Route path="/transfer-requests" element={<TransferRequestsPage />} />
          <Route path="/returns" element={<DamagePage />} />
          <Route path="/receive-returns" element={<FacilityReturnsPage />} />
          <Route path="/damage" element={<Navigate to="/returns" replace />} />
          <Route path="/expiry" element={<ExpiryPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/account" element={<FacilityAccountPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          {allNavigationItems
            .filter(
              (item) =>
                ![
                  '/dashboard',
                  '/inventory',
                  '/drugs',
                  '/receiving',
                  '/dispensing',
                  '/adjustments',
                  '/requisitions',
                  '/deliveries',
                  '/returns',
                  '/receive-returns',
                  '/expiry',
                  '/reports',
                  '/account',
                  '/users',
                  '/settings',
                  '/audit'
                ].includes(item.to)
            )
            .map((item) => (
              <Route key={item.to} path={item.to} element={<ComingSoon title={item.label} />} />
            ))}
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
