import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LgShell from '../lg/LgShell.jsx';
import VendorFormDrawer from './VendorFormDrawer.jsx';
import VendorDetailDrawer from './VendorDetailDrawer.jsx';
import { statusMeta } from './vendorStatus.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatQuantity } from '../../utils/format.js';
import * as vendorsService from '../../services/vendors.service.js';

const statusFilters = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_screening', label: 'Awaiting screening' },
  { value: 'screened', label: 'Screened' },
  { value: 'registered', label: 'Registered' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'excluded', label: 'Excluded' }
];

const PAGE_SIZE = 20;

export default function VendorsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDORS_MANAGE);
  const canScreen = hasPermission(PERMISSIONS.VENDORS_SCREEN);
  const canRegister = hasPermission(PERMISSIONS.VENDORS_REGISTER);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(canManage ? 'all' : 'registered');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ open: false, vendor: null });
  const [detail, setDetail] = useState({ open: false, vendorId: null });
  const debouncedSearch = useDebouncedValue(search, 350);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorsService.listVendors({
        search: debouncedSearch || undefined,
        status,
        page,
        pageSize: PAGE_SIZE
      });
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'The vendor register could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status]);

  const handleSaved = (saved, wasEdit) => {
    setForm({ open: false, vendor: null });
    setNotice(
      wasEdit
        ? `${saved.legalName} was updated.`
        : `${saved.legalName} was registered. Give the vendor the sign-in details you set.`
    );
    load();
  };

  const openEdit = (vendor) => {
    setDetail({ open: false, vendorId: null });
    setForm({ open: true, vendor });
  };

  const vendors = data?.items || [];
  const pagination = data?.pagination;

  return (
    <LgShell>
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon-500">Procurement</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary-900">Vendors</h1>
            <p className="mt-1 text-sm text-primary-600">
              {canManage
                ? 'Vendors work across the whole state. Register a vendor, screen their profile and publish their stock.'
                : 'Registered vendors and the stock they hold. Every local government buys from the same list.'}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setForm({ open: true, vendor: null })}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Register vendor
              </Button>
            ) : null}
          </div>
        </header>

        {notice ? (
          <Alert tone="success" className="animate-none">
            {notice}
          </Alert>
        ) : null}

        <div className="surface">
          <div className="flex flex-col gap-3 border-b border-sand-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, code or TIN"
                aria-label="Search vendors"
                className="field pl-9"
              />
            </div>

            {canManage ? (
              <div className="flex flex-wrap gap-1 rounded-xl bg-sand-100 p-1">
                {statusFilters.map((filter) => (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setStatus(filter.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      status === filter.value
                        ? 'bg-white text-primary-900 shadow-sm'
                        : 'text-primary-600 hover:text-primary-900'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {error ? (
            <div className="p-4 sm:p-5">
              <Alert tone="error" title="Vendor register unavailable">
                {error}
              </Alert>
            </div>
          ) : null}

          {!error && loading && vendors.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-primary-500">Loading vendors…</p>
          ) : null}

          {!error && !loading && vendors.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-primary-800">No vendors in this view</p>
              <p className="mt-1 text-xs text-primary-500">
                {canManage
                  ? 'Register your first supplier to start procurement.'
                  : 'No vendor has been registered yet. Check back once the state team registers one.'}
              </p>
            </div>
          ) : null}

          {!error && vendors.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-sand-50 text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                      Vendor
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Contact
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Stock lines
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {vendors.map((vendor) => {
                    const meta = statusMeta(vendor.status);
                    return (
                      <tr key={vendor.id} className="hover:bg-sand-50">
                        <td className="px-4 py-3 sm:px-5">
                          <button
                            type="button"
                            onClick={() => setDetail({ open: true, vendorId: vendor.id })}
                            className="text-left"
                          >
                            <span className="block font-semibold text-primary-900">{vendor.legalName}</span>
                            <span className="block text-xs text-primary-500">
                              {vendor.vendorCode}
                              {vendor.tradingName ? ` · ${vendor.tradingName}` : ''}
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-primary-600">
                          <span className="block">{vendor.contactName || '—'}</span>
                          <span className="block">{vendor.contactPhone || '—'}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-primary-600">{formatQuantity(vendor.stockCount)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right sm:px-5">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDetail({ open: true, vendorId: vendor.id })}
                            >
                              Open
                            </Button>
                            {canManage && vendor.status !== 'excluded' ? (
                              <Button size="sm" variant="outline" onClick={() => openEdit(vendor)}>
                                Edit
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {pagination && pagination.total > 0 ? (
            <div className="flex flex-col gap-2 border-t border-sand-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs text-primary-500">
                Showing {(pagination.page - 1) * pagination.pageSize + 1}–
                {Math.min(pagination.page * pagination.pageSize, pagination.total)} of{' '}
                {formatQuantity(pagination.total)} vendors
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={pagination.page <= 1 || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-sand-300 px-2.5 py-1.5 text-xs font-semibold text-primary-700 transition hover:bg-primary-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </button>
                <span className="text-xs font-medium text-primary-600">
                  {pagination.page} / {pagination.totalPages || 1}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(pagination.totalPages || 1, current + 1))}
                  disabled={pagination.page >= pagination.totalPages || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-sand-300 px-2.5 py-1.5 text-xs font-semibold text-primary-700 transition hover:bg-primary-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <VendorFormDrawer
        open={form.open}
        vendor={form.vendor}
        onClose={() => setForm({ open: false, vendor: null })}
        onSaved={handleSaved}
      />

      <VendorDetailDrawer
        open={detail.open}
        vendorId={detail.vendorId}
        canManage={canManage}
        canScreen={canScreen}
        canRegister={canRegister}
        onEdit={openEdit}
        onClose={() => setDetail({ open: false, vendorId: null })}
        onChanged={load}
      />
    </LgShell>
  );
}
