import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LgShell from './LgShell.jsx';
import * as lgService from '../../services/lg.service.js';
import { formatCurrency, formatDate, formatDateTime, formatQuantity, titleCase } from '../../utils/format.js';

export default function LgDispatchesPage() {
  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await lgService.listDispatches();
      setDispatches(result || []);
    } catch (loadError) {
      setError(loadError.message || 'Dispatches could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (dispatch) => {
    if (openId === dispatch.id) {
      setOpenId(null);
      setDetail(null);
      setDetailError('');
      return;
    }
    setOpenId(dispatch.id);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const result = await lgService.getDispatch(dispatch.id);
      setDetail(result);
    } catch (loadError) {
      setDetailError(loadError.message || 'The contents of this dispatch could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <LgShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Dispatches</h1>
          <p className="text-xs text-primary-500">Stock sent from the LG store to facilities</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} loading={loading}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}

      <section className="mt-4 rounded-2xl border border-sand-200 bg-white">
        <ul className="divide-y divide-sand-100">
          {dispatches.map((dispatch) => {
            const open = openId === dispatch.id;
            return (
              <li key={dispatch.id}>
                <button
                  type="button"
                  onClick={() => toggle(dispatch)}
                  aria-expanded={open}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-primary-800">{dispatch.dispatchNumber}</p>
                    <p className="text-xs text-primary-500">
                      {dispatch.centreName} · {dispatch.itemCount} item(s) ·{' '}
                      {formatQuantity(dispatch.totalQuantity)} units
                    </p>
                  </div>
                  <div className="flex items-start gap-2 text-right text-xs text-primary-500">
                    <div>
                      <p className="font-semibold text-primary-700">{titleCase(dispatch.status)}</p>
                      <p>{formatDateTime(dispatch.dispatchedAt)}</p>
                    </div>
                    {open ? (
                      <ChevronUp className="mt-0.5 h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="mt-0.5 h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                </button>

                {open ? (
                  <div className="px-4 pb-4">
                    {detailLoading ? (
                      <p className="text-xs text-primary-400">Loading the contents...</p>
                    ) : null}
                    {detailError ? <p className="text-xs text-maroon-600">{detailError}</p> : null}
                    {detail && detail.id === dispatch.id ? (
                      <>
                        <div className="mt-1 overflow-x-auto rounded-xl border border-sand-200">
                          <table className="min-w-full text-xs">
                            <thead className="bg-sand-100 text-left text-[11px] uppercase tracking-wide text-primary-500">
                              <tr>
                                <th className="px-3 py-2">Drug</th>
                                <th className="px-3 py-2">Batch</th>
                                <th className="px-3 py-2 text-right">Qty</th>
                                <th className="px-3 py-2 text-right">Price</th>
                                <th className="px-3 py-2">Expiry</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-sand-100">
                              {(detail.items || []).map((item) => (
                                <tr key={item.id}>
                                  <td className="px-3 py-2">
                                    <p className="font-semibold text-primary-800">{item.drugName}</p>
                                    <p className="text-[11px] text-primary-400">
                                      {item.drugCode} · {item.unitOfMeasure}
                                    </p>
                                  </td>
                                  <td className="px-3 py-2 text-primary-700">
                                    {item.batchNumber || '—'}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <p className="font-semibold text-primary-800">
                                      {formatQuantity(item.quantity)}
                                    </p>
                                    {Number(item.acceptedQuantity) > 0 ? (
                                      <p className="text-[11px] text-primary-400">
                                        {formatQuantity(item.acceptedQuantity)} accepted
                                      </p>
                                    ) : null}
                                  </td>
                                  <td className="px-3 py-2 text-right text-primary-700">
                                    {item.unitCost === null || item.unitCost === undefined
                                      ? '—'
                                      : formatCurrency(item.unitCost)}
                                  </td>
                                  <td className="px-3 py-2 text-primary-600">
                                    {item.expiryDate ? formatDate(item.expiryDate) : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {detail.notes ? (
                          <p className="mt-2 text-[11px] text-primary-500">Note: {detail.notes}</p>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
          {!loading && dispatches.length === 0 ? (
            <li className="px-4 py-8 text-center text-xs text-primary-400">
              No dispatches yet. Approve a request and post a dispatch to see it here.
            </li>
          ) : null}
        </ul>
      </section>
    </LgShell>
  );
}
