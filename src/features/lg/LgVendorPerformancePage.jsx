import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LgShell from './LgShell.jsx';
import { formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as vendorRequestsService from '../../services/vendorRequests.service.js';

const scoreClass = (score) => {
  if (score === null || score === undefined) {
    return 'border-slate-300 bg-slate-100 text-slate-600';
  }
  if (score >= 80) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (score >= 50) {
    return 'border-amber-200 bg-amber-50 text-amber-700';
  }
  return 'border-rose-200 bg-rose-50 text-rose-700';
};

const rateText = (value) => (value === null || value === undefined ? '-' : `${value}%`);

export default function LgVendorPerformancePage() {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listVendorPerformance();
      setItems(result?.items || []);
      setCounts(result?.counts || null);
    } catch (loadError) {
      setItems([]);
      setCounts(null);
      setError(loadError.message || 'The vendor performance could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (vendorId) => {
    setDetailLoading(true);
    setDetailError('');
    try {
      const result = await vendorRequestsService.getVendorPerformance(vendorId);
      setDetail(result);
    } catch (loadError) {
      setDetailError(loadError.message || 'That vendor could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Vendor performance</h1>
            <p className="mt-1 text-sm text-primary-600">
              The score comes from two things: the deliveries that came on the promised day, and
              the units that arrived out of the units ordered. Open discrepancy cases are shown
              beside the score.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {counts ? (
          <p className="text-xs text-primary-500">
            {counts.vendors} vendor(s) with an order · {counts.scored} with a score ·{' '}
            {counts.late} late delivery(s) · {counts.openCases} open case(s)
          </p>
        ) : null}

        {loading && items.length === 0 ? (
          <p className="text-sm text-primary-500">Loading vendor performance...</p>
        ) : items.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">
              No vendor has an order in this local government yet. Send a vendor request and the
              performance starts here.
            </p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Vendor</th>
                  <th className="px-3 py-2 text-center">Score</th>
                  <th className="px-3 py-2 text-right">On time</th>
                  <th className="px-3 py-2 text-right">Fill rate</th>
                  <th className="px-3 py-2 text-right">Orders</th>
                  <th className="px-3 py-2 text-right">Late</th>
                  <th className="px-3 py-2 text-right">Avg late</th>
                  <th className="px-3 py-2 text-right">Short closed</th>
                  <th className="px-3 py-2 text-right">Open cases</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.vendorId} className="border-t border-sand-200">
                    <td className="px-3 py-2">
                      <span className="block font-semibold text-primary-900">{item.vendorName}</span>
                      <span className="block text-[10px] text-primary-500">
                        {item.vendorCode || 'No code'}
                        {item.vendorStatus ? ` · ${item.vendorStatus}` : ''}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={`inline-flex min-w-[2rem] justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${scoreClass(
                          item.score
                        )}`}
                      >
                        {item.score === null ? '-' : item.score}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-primary-700">
                      {rateText(item.onTimeRate)}
                      <span className="block text-[10px] text-primary-400">
                        {item.onTimeOrders}/{item.onTimeOrders + item.lateOrders}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-primary-700">
                      {rateText(item.fillRate)}
                    </td>
                    <td className="px-3 py-2 text-right text-primary-700">{item.ordersIssued}</td>
                    <td className="px-3 py-2 text-right text-primary-700">{item.lateOrders}</td>
                    <td className="px-3 py-2 text-right text-primary-700">
                      {item.averageDaysLate === null ? '-' : `${item.averageDaysLate} d`}
                    </td>
                    <td className="px-3 py-2 text-right text-primary-700">
                      {item.shortClosedOrders}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-primary-900">
                      {item.openCases}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDetail(item.vendorId)}
                        loading={detailLoading && !detail}
                      >
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailError ? <Alert variant="error">{detailError}</Alert> : null}

        {detail ? (
          <section className="surface space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-900">{detail.vendor.vendorName}</p>
                <p className="text-[11px] text-primary-500">
                  {detail.vendor.vendorCode || 'No code'} · {detail.items.length} order(s), latest
                  first
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setDetail(null)}>
                <X className="h-4 w-4" aria-hidden="true" />
                Close
              </Button>
            </div>

            {detail.items.length === 0 ? (
              <p className="text-sm text-primary-600">This vendor has no order yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                    <tr>
                      <th className="px-2 py-2">PO number</th>
                      <th className="px-2 py-2">Request</th>
                      <th className="px-2 py-2">Promised</th>
                      <th className="px-2 py-2">First receipt</th>
                      <th className="px-2 py-2 text-right">Days late</th>
                      <th className="px-2 py-2 text-right">Ordered</th>
                      <th className="px-2 py-2 text-right">Arrived</th>
                      <th className="px-2 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((order) => (
                      <tr key={order.poNumber} className="border-t border-sand-200">
                        <td className="px-2 py-2 font-semibold text-primary-900">
                          {order.poNumber}
                        </td>
                        <td className="px-2 py-2 text-primary-700">{order.reference || '-'}</td>
                        <td className="px-2 py-2 text-primary-700">
                          {order.promisedDate ? formatDate(order.promisedDate) : 'Not given'}
                        </td>
                        <td className="px-2 py-2 text-primary-700">
                          {order.receivedAt ? formatDateTime(order.receivedAt) : 'Not yet'}
                        </td>
                        <td className="px-2 py-2 text-right font-semibold text-primary-900">
                          {order.daysLate === null
                            ? '-'
                            : order.daysLate > 0
                              ? `${order.daysLate} late`
                              : 'On time'}
                        </td>
                        <td className="px-2 py-2 text-right text-primary-700">
                          {formatQuantity(order.orderedQuantity)}
                        </td>
                        <td className="px-2 py-2 text-right text-primary-700">
                          {formatQuantity(order.receivedQuantity)}
                        </td>
                        <td className="px-2 py-2 text-primary-700">
                          {order.status.replace('_', ' ')}
                          {order.shortClosedQuantity > 0
                            ? ` · ${formatQuantity(order.shortClosedQuantity)} short`
                            : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </LgShell>
  );
}
