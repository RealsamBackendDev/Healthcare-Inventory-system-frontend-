import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import VendorDrugDrawer from './VendorDrugDrawer.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

export default function VendorDrugsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_STOCK_MANAGE);
  const [drugs, setDrugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [drawer, setDrawer] = useState({ open: false, drug: null });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listVendorDrugs({ includeRetired: 'true' });
      setDrugs(result?.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Your drugs could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaved = async (message) => {
    setDrawer({ open: false, drug: null });
    setNotice(message);
    await load();
  };

  const toggleActive = async (drug) => {
    const confirmed = window.confirm(
      drug.isActive
        ? `Retire ${drug.brandName}? It will no longer appear when you create a GRN.`
        : `Bring ${drug.brandName} back into your drug list?`
    );
    if (!confirmed) {
      return;
    }
    try {
      await vendorPortalService.updateVendorDrug(drug.id, { isActive: !drug.isActive });
      setNotice(drug.isActive ? 'Drug retired.' : 'Drug restored.');
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The drug could not be updated.');
    }
  };

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">My drugs</h1>
            <p className="mt-1 text-sm text-primary-600">
              Drugs you add here appear when you create a GRN. Only your account sees them.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setDrawer({ open: true, drug: null })}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create new drug
              </Button>
            ) : null}
          </div>
        </div>

        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="surface overflow-hidden">
          {loading && drugs.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-primary-500">Loading your drugs…</p>
          ) : null}

          {!loading && drugs.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-primary-800">No drugs yet</p>
              <p className="mt-1 text-xs text-primary-500">
                Create a drug first — brand name, generic name, strength and dosage form — then it will
                be available when you record a GRN.
              </p>
            </div>
          ) : null}

          {drugs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-sand-50 text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">Brand name</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Generic name</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Strength</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Dosage form</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Reorder level</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {drugs.map((drug) => (
                    <tr key={drug.id} className={drug.isActive ? 'hover:bg-sand-50' : 'bg-sand-50/60'}>
                      <td className="px-4 py-3 sm:px-5">
                        <span className="block font-semibold text-primary-900">{drug.brandName}</span>
                        {!drug.isActive ? (
                          <span className="mt-1 inline-flex rounded-full border border-sand-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary-400">
                            Retired
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-primary-700">{drug.genericName || '—'}</td>
                      <td className="px-4 py-3 text-xs text-primary-700">{drug.strength || '—'}</td>
                      <td className="px-4 py-3 text-xs text-primary-700">{drug.dosageForm}</td>
                      <td className="px-4 py-3 text-xs text-primary-700">
                        {formatQuantity(drug.reorderLevel)}
                      </td>
                      <td className="px-4 py-3 text-right sm:px-5">
                        {canManage ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDrawer({ open: true, drug })}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              Edit
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => toggleActive(drug)}>
                              {drug.isActive ? 'Retire' : 'Restore'}
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>

      <VendorDrugDrawer
        open={drawer.open}
        drug={drawer.drug}
        onClose={() => setDrawer({ open: false, drug: null })}
        onSaved={handleSaved}
      />
    </VendorShell>
  );
}
