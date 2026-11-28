import { useCallback, useEffect, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { formatCurrency, formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as vendorsService from '../../services/vendors.service.js';
import { expiryMeta, statusMeta } from './vendorStatus.js';

const reasonFor = (message) => {
  const value = window.prompt(message, '');
  if (value === null) {
    return null;
  }
  if (!value.trim()) {
    window.alert('A reason is required.');
    return null;
  }
  return value.trim();
};

export default function VendorDetailDrawer({
  open,
  vendorId,
  onClose,
  onChanged,
  canManage,
  canScreen,
  canRegister,
  onEdit
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    if (!vendorId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await vendorsService.getVendor(vendorId);
      setDetail(result);
    } catch (loadError) {
      setError(loadError.message || 'The vendor could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [vendorId]);

  useEffect(() => {
    if (open && vendorId) {
      setNotice('');
      setNotes('');
      setDetail(null);
      load();
    }
  }, [open, vendorId, load]);

  const run = async (label, action) => {
    setBusy(label);
    setError('');
    setNotice('');
    try {
      const result = await action();
      setNotice(result || 'Saved.');
      await load();
      onChanged();
    } catch (actionError) {
      setError(actionError.message || 'The action could not be completed.');
    } finally {
      setBusy('');
    }
  };

  const handleScreen = (decision) =>
    run(decision, async () => {
      if (decision === 'reject' && !notes.trim()) {
        throw new Error('Add a note explaining why the profile is being returned.');
      }
      await vendorsService.screenVendor(vendorId, { decision, notes: notes.trim() || null });
      return decision === 'approve' ? 'Vendor screened and confirmed.' : 'Vendor returned to draft.';
    });

  const handleRegister = (decision) =>
    run(decision, async () => {
      if (decision === 'reject' && !notes.trim()) {
        throw new Error('Add a note explaining why registration is being declined.');
      }
      await vendorsService.registerVendor(vendorId, { decision, notes: notes.trim() || null });
      return decision === 'register'
        ? 'Vendor registered. Every local government can now see its stock.'
        : 'Registration declined; the vendor is back in draft.';
    });

  const handleStatus = (action, message) =>
    run(action, async () => {
      const reason = action === 'reinstate' ? null : reasonFor(message);
      if (action !== 'reinstate' && !reason) {
        throw new Error('A reason is required.');
      }
      await vendorsService.changeVendorStatus(vendorId, { action, reason });
      const labels = {
        suspend: 'Vendor suspended.',
        reinstate: 'Vendor reinstated.',
        exclude: 'Vendor excluded.',
        reopen: 'Vendor reopened for screening.'
      };
      return labels[action];
    });

  const vendor = detail?.vendor;
  const meta = vendor ? statusMeta(vendor.status) : null;
  const stock = detail?.stock || [];
  const accounts = detail?.accounts || [];
  const stockValue = stock.reduce(
    (total, line) => total + Number(line.quantityAvailable) * Number(line.unitPrice),
    0
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={vendor?.legalName || 'Vendor'}
      subtitle={
        vendor
          ? `${vendor.vendorCode}${vendor.tradingName ? ` · ${vendor.tradingName}` : ''}`
          : 'Loading vendor'
      }
    >
      {error ? (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}
      {notice ? (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      ) : null}

      {loading && !vendor ? <p className="py-10 text-center text-sm text-primary-500">Loading vendor…</p> : null}

      {vendor ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
              {meta.label}
            </span>
            <span className="text-xs text-primary-500">
              {stock.length} stock line(s) · {formatCurrency(stockValue)}
            </span>
          </div>

          {vendor.statusReason ? (
            <p className="rounded-xl border border-sand-200 bg-sand-50 px-3 py-2 text-xs text-primary-600">
              {vendor.statusReason}
            </p>
          ) : null}

          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Contact</dt>
              <dd className="text-sm text-primary-900">{vendor.contactName || '—'}</dd>
              <dd className="text-xs text-primary-600">{vendor.contactPhone || '—'}</dd>
              <dd className="text-xs text-primary-600">{vendor.contactEmail || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Identifiers</dt>
              <dd className="text-sm text-primary-900">TIN {vendor.tin || '—'}</dd>
              <dd className="text-xs text-primary-600">RC {vendor.registrationNumber || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Address</dt>
              <dd className="text-sm text-primary-800">{vendor.address || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Bank details</dt>
              <dd className="text-sm text-primary-800">
                {vendor.bankName || '—'} · {vendor.bankAccountName || '—'} · {vendor.bankAccountNumber || '—'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Screening</dt>
              <dd className="text-xs text-primary-600">
                {vendor.screenedByName
                  ? `${vendor.screenedByName} · ${formatDateTime(vendor.screenedAt)}`
                  : 'Not screened yet'}
              </dd>
              {vendor.screeningNotes ? (
                <dd className="mt-1 text-xs text-primary-600">{vendor.screeningNotes}</dd>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Registration</dt>
              <dd className="text-xs text-primary-600">
                {vendor.registeredByName
                  ? `${vendor.registeredByName} · ${formatDateTime(vendor.registeredAt)}`
                  : 'Not registered yet'}
              </dd>
            </div>
          </dl>

          {['pending_screening', 'screened'].includes(vendor.status) ? (
            <div className="rounded-xl border border-sand-200 p-3">
              <label className="field-label" htmlFor="vendor-screening-notes">
                {vendor.status === 'screened' ? 'Registration notes' : 'Screening notes'}
              </label>
              <textarea
                id="vendor-screening-notes"
                rows={2}
                className="field"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Checks done, documents seen or the reason for returning it"
              />
              {vendor.status === 'pending_screening' && canScreen ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" loading={busy === 'approve'} onClick={() => handleScreen('approve')}>
                    Confirm screening
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={busy === 'reject'}
                    onClick={() => handleScreen('reject')}
                  >
                    Return to vendor
                  </Button>
                </div>
              ) : null}
              {vendor.status === 'screened' && canRegister ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" loading={busy === 'register'} onClick={() => handleRegister('register')}>
                    Register vendor
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={busy === 'reject'}
                    onClick={() => handleRegister('reject')}
                  >
                    Decline registration
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {canManage && vendor.status !== 'excluded' && onEdit ? (
              <Button size="sm" variant="outline" onClick={() => onEdit(vendor)}>
                Edit profile
              </Button>
            ) : null}
            {vendor.status === 'registered' && canManage ? (
              <Button
                size="sm"
                variant="outline"
                loading={busy === 'suspend'}
                onClick={() => handleStatus('suspend', 'Why is this vendor being suspended?')}
              >
                Suspend
              </Button>
            ) : null}
            {vendor.status === 'suspended' && canManage ? (
              <Button size="sm" loading={busy === 'reinstate'} onClick={() => handleStatus('reinstate')}>
                Reinstate
              </Button>
            ) : null}
            {(vendor.status === 'registered' || vendor.status === 'suspended') && canManage ? (
              <Button
                size="sm"
                variant="danger"
                loading={busy === 'exclude'}
                onClick={() => handleStatus('exclude', 'Why is this vendor being excluded?')}
              >
                Exclude
              </Button>
            ) : null}
            {vendor.status === 'excluded' && canManage ? (
              <Button
                size="sm"
                variant="outline"
                loading={busy === 'reopen'}
                onClick={() => handleStatus('reopen', 'Why should this vendor be reviewed again?')}
              >
                Reopen for screening
              </Button>
            ) : null}
          </div>

          <section className="rounded-xl border border-sand-200">
            <div className="border-b border-sand-200 px-3 py-2">
              <p className="text-sm font-semibold text-primary-900">Stock published by the vendor</p>
              <p className="text-xs text-primary-500">Batch, expiry, price and quantity the vendor holds.</p>
            </div>

            {stock.length === 0 ? (
              <p className="px-3 py-4 text-xs text-primary-500">This vendor has not published any stock yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs">
                  <thead className="bg-sand-50 uppercase tracking-wide text-primary-500">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">Drug</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Batch</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Expiry</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Qty</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200">
                    {stock.map((line) => {
                      const expiry = expiryMeta(line.expiryState);
                      return (
                        <tr key={line.id}>
                          <td className="px-3 py-2">
                            <span className="block font-medium text-primary-900">{line.drugName}</span>
                            <span className="text-primary-500">
                              {[line.strength, line.dosageForm, line.unitOfMeasure].filter(Boolean).join(' · ')}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-primary-700">{line.batchNumber}</td>
                          <td className="px-3 py-2">
                            <span className="block text-primary-700">{formatDate(line.expiryDate)}</span>
                            <span className={`mt-0.5 inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${expiry.className}`}>
                              {expiry.label}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-primary-700">{formatQuantity(line.quantityAvailable)}</td>
                          <td className="px-3 py-2 text-primary-700">{formatCurrency(line.unitPrice)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {accounts.length > 0 ? (
            <section>
              <p className="text-sm font-semibold text-primary-900">Sign-in accounts</p>
              <ul className="mt-2 space-y-1.5">
                {accounts.map((account) => (
                  <li key={account.id} className="rounded-xl bg-sand-50 px-3 py-2 text-xs text-primary-700">
                    <span className="font-semibold text-primary-900">{account.fullName}</span> · {account.email}
                    {account.isPrimary ? ' · primary' : ''}
                    {account.isActive ? '' : ' · inactive'}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <p className="text-sm font-semibold text-primary-900">Status history</p>
            <ul className="mt-2 space-y-2">
              {detail.history.map((entry, index) => (
                <li key={`${entry.createdAt}-${index}`} className="rounded-xl bg-sand-50 px-3 py-2">
                  <p className="text-xs font-semibold text-primary-800">
                    {statusMeta(entry.toStatus).label}
                    {entry.actorName ? ` · ${entry.actorName}` : ''}
                  </p>
                  <p className="text-[11px] text-primary-500">{formatDateTime(entry.createdAt)}</p>
                  {entry.reason ? <p className="mt-1 text-xs text-primary-600">{entry.reason}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </Drawer>
  );
}
