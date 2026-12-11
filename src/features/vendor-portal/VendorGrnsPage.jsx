import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

export default function VendorGrnsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_STOCK_MANAGE);
  const [grns, setGrns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listGrns({ pageSize: 50 });
      setGrns(result?.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Your GRNs could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Receive stock</h1>
            <p className="mt-1 text-sm text-primary-600">
              Every delivery you receive from your supplier, with the purchase prices that must match the
              hardcopy invoice.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canManage ? (
              <Link to="/vendor/grn/new">
                <Button size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New GRN
                </Button>
              </Link>
            ) : null}
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="surface overflow-hidden">
          {loading && grns.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-primary-500">Loading your GRNs…</p>
          ) : null}

          {!loading && grns.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-primary-800">No GRN yet</p>
              <p className="mt-1 text-xs text-primary-500">
                When a supplier delivers stock, record it here. The quantities go straight into the stock
                you can supply.
              </p>
            </div>
          ) : null}

          {grns.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-sand-50 text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">GRN</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Received</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Supplier</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Lines</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Total</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {grns.map((grn) => (
                    <tr key={grn.id} className="hover:bg-sand-50">
                      <td className="px-4 py-3 font-semibold text-primary-900 sm:px-5">{grn.grnNumber}</td>
                      <td className="px-4 py-3 text-xs text-primary-700">{formatDate(grn.receivedDate)}</td>
                      <td className="px-4 py-3 text-xs text-primary-700">
                        <span className="block">{grn.supplierName}</span>
                        {grn.supplierInvoiceNumber ? (
                          <span className="block text-primary-400">
                            Invoice {grn.supplierInvoiceNumber}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-primary-700">{formatQuantity(grn.itemCount)}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-primary-800">
                        {formatCurrency(grn.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right sm:px-5">
                        <Link to={`/vendor/grn/${grn.id}`}>
                          <Button variant="ghost" size="sm">
                            View invoice
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </VendorShell>
  );
}
