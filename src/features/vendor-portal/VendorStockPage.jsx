import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Pencil, Plus, RefreshCw, Send } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import VendorStockDrawer from './VendorStockDrawer.jsx';
import { expiryMeta } from '../vendors/vendorStatus.js';
import { useAuth } from '../../hooks/useAuth.js';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const statusHelp = {
  draft: 'Add the stock you can supply, then submit your profile for screening.',
  pending_screening: 'Your profile is waiting for the state team to screen it.',
  screened: 'Screening confirmed. The state team will register you next.',
  registered: 'You are registered. Every local government can see this stock.',
  suspended: 'Your account is suspended. Contact the state team before taking new orders.',
  excluded: 'Your account is excluded. Contact the state team.'
};

const expiryDaysLeft = (value) => {
  if (!value) {
    return null;
  }
  const parts = String(value).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return null;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((expiry.getTime() - today.getTime()) / 86400000);
};

export default function VendorStockPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('vendor_portal.stock_manage');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [drawer, setDrawer] = useState({ open: false, line: null });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.getProfile();
      setProfile(result);
    } catch (loadError) {
      setError(loadError.message || 'Your stock could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const vendor = profile?.vendor;
  const stock = profile?.stock || [];
  const totalUnits = stock.reduce((total, line) => total + Number(line.quantityAvailable), 0);
  const totalValue = stock.reduce(
    (total, line) => total + Number(line.quantityAvailable) * Number(line.unitPrice),
    0
  );

  const expiryAlerts = useMemo(() => {
    return stock
      .map((line) => ({ line, days: expiryDaysLeft(line.expiryDate) }))
      .filter((entry) => entry.days !== null && entry.days <= 90)
      .sort((left, right) => left.days - right.days);
  }, [stock]);

  const expiredAlerts = expiryAlerts.filter((entry) => entry.days < 0);
  const soonAlerts = expiryAlerts.filter((entry) => entry.days >= 0);
  const expiredUnits = expiredAlerts.reduce(
    (sum, entry) => sum + Number(entry.line.quantityAvailable),
    0
  );
  const expiredValue = expiredAlerts.reduce(
    (sum, entry) => sum + Number(entry.line.quantityAvailable) * Number(entry.line.unitPrice),
    0
  );

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await vendorPortalService.submitForScreening();
      setNotice('Profile submitted. The state team will screen it and get back to you.');
      await load();
    } catch (submitError) {
      setError(submitError.message || 'The profile could not be submitted.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaved = async (message) => {
    setDrawer({ open: false, line: null });
    setNotice(message);
    await load();
  };

  const retire = async (line) => {
    const confirmed = window.confirm(`Remove ${line.drugName} batch ${line.batchNumber} from your stock list?`);
    if (!confirmed) {
      return;
    }
    try {
      await vendorPortalService.updateStock(line.id, { isActive: false });
      setNotice('Stock line retired.');
      await load();
    } catch (retireError) {
      setError(retireError.message || 'The stock line could not be retired.');
    }
  };

  return (
    <VendorShell>
      <div className="space-y-4">
        {vendor ? (
          <div className="rounded-2xl border border-sand-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-primary-900">Stock on hand</h1>
                <p className="mt-1 text-sm text-primary-600">{statusHelp[vendor.status] || ''}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={load} loading={loading}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Refresh
                </Button>
                {canManage && vendor.status !== 'excluded' ? (
                  <Button size="sm" onClick={() => setDrawer({ open: true, line: null })}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add stock
                  </Button>
                ) : null}
                {canManage && vendor.status === 'draft' ? (
                  <Button size="sm" variant="outline" onClick={handleSubmit} loading={submitting}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit for screening
                  </Button>
                ) : null}
              </div>
            </div>

            {vendor.statusReason ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-maroon-200 bg-maroon-50 px-3 py-2 text-xs text-maroon-600">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {vendor.statusReason}
              </p>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-sand-50 px-3 py-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Stock lines</dt>
                <dd className="text-lg font-bold text-primary-900">{formatQuantity(stock.length)}</dd>
              </div>
              <div className="rounded-xl bg-sand-50 px-3 py-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Total units</dt>
                <dd className="text-lg font-bold text-primary-900">{formatQuantity(totalUnits)}</dd>
              </div>
              <div className="rounded-xl bg-sand-50 px-3 py-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Value</dt>
                <dd className="text-lg font-bold text-primary-900">{formatCurrency(totalValue)}</dd>
              </div>
            </dl>
          </div>
        ) : null}

        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}

        {expiryAlerts.length > 0 ? (
          <div className="rounded-2xl border border-maroon-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon-50 text-maroon-600">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-maroon-700">Expiry alert</p>
                <p className="mt-1 text-xs text-primary-700">
                  {expiredAlerts.length > 0
                    ? `${formatQuantity(expiredAlerts.length)} batch(es) are already expired (${formatQuantity(
                        expiredUnits
                      )} units, ${formatCurrency(expiredValue)}). Expired stock cannot be sent out.`
                    : 'No batch has expired yet.'}
                  {soonAlerts.length > 0
                    ? ` ${formatQuantity(soonAlerts.length)} batch(es) will expire within 90 days.`
                    : ''}
                </p>

                <ul className="mt-3 divide-y divide-sand-200">
                  {expiryAlerts.slice(0, 5).map((entry) => (
                    <li key={entry.line.id} className="flex items-center gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-primary-900">
                          {entry.line.drugName} · batch {entry.line.batchNumber}
                        </p>
                        <p className="text-[11px] text-primary-500">
                          Expires {formatDate(entry.line.expiryDate)} · {formatQuantity(entry.line.quantityAvailable)} units
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          entry.days < 0
                            ? 'border-maroon-600 bg-maroon-600 text-white'
                            : 'border-maroon-200 bg-maroon-50 text-maroon-600'
                        }`}
                      >
                        {entry.days < 0
                          ? `Expired ${Math.abs(entry.days)} day(s) ago`
                          : `${entry.days} day(s) left`}
                      </span>
                    </li>
                  ))}
                </ul>

                {expiryAlerts.length > 5 ? (
                  <p className="mt-2 text-[11px] text-primary-500">
                    plus {formatQuantity(expiryAlerts.length - 5)} more batch(es). The full list is on Reports → Expiring.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <div className="surface">
          {loading && !vendor ? (
            <p className="px-4 py-12 text-center text-sm text-primary-500">Loading your stock…</p>
          ) : null}

          {!loading && stock.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-primary-800">No stock published yet</p>
              <p className="mt-1 text-xs text-primary-500">
                Add each batch you hold with its price and quantity. Local governments see this list once you are
                registered.
              </p>
            </div>
          ) : null}

          {stock.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-sand-50 text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">Drug</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Batch</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Expiry</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Quantity</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Unit price</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {stock.map((line) => {
                    const expiry = expiryMeta(line.expiryState);
                    return (
                      <tr key={line.id} className="hover:bg-sand-50">
                        <td className="px-4 py-3 sm:px-5">
                          <span className="block font-semibold text-primary-900">{line.drugName}</span>
                          <span className="block text-xs text-primary-500">
                            {[line.strength, line.dosageForm, line.unitOfMeasure].filter(Boolean).join(' · ')}
                            {line.vendorSku ? ` · SKU ${line.vendorSku}` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-primary-700">{line.batchNumber}</td>
                        <td className="px-4 py-3 text-xs text-primary-700">
                          <span className="block">{formatDate(line.expiryDate)}</span>
                          <span
                            className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${expiry.className}`}
                          >
                            {expiry.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-primary-700">{formatQuantity(line.quantityAvailable)}</td>
                        <td className="px-4 py-3 text-xs text-primary-700">{formatCurrency(line.unitPrice)}</td>
                        <td className="px-4 py-3 text-right sm:px-5">
                          {canManage ? (
                            <div className="flex justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDrawer({ open: true, line })}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => retire(line)}>
                                Retire
                              </Button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        {profile?.accounts?.length ? (
          <p className="text-center text-[11px] text-primary-400">
            Signed in as {profile.accounts[0].email}. Ask the state team if a colleague needs their own login.
          </p>
        ) : null}
      </div>

      <VendorStockDrawer
        open={drawer.open}
        line={drawer.line}
        onClose={() => setDrawer({ open: false, line: null })}
        onSaved={handleSaved}
      />
    </VendorShell>
  );
}
