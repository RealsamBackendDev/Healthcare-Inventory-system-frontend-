import { useCallback, useEffect, useState } from 'react';
import { Building2, ChevronLeft, FileSearch, MapPin } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

export default function StateDrilldownPage() {
  const { hasPermission } = useAuth();
  const canOpen = hasPermission(PERMISSIONS.STATE_ANALYTICS_DRILLDOWN);

  const [levels, setLevels] = useState(null);
  const [detail, setDetail] = useState(null);
  const [centre, setCentre] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const loadLevels = useCallback(async () => {
    const data = await stateAnalyticsService.getDrilldownLocalGovernments();
    setLevels(data);
    return data;
  }, []);

  useEffect(() => {
    if (!canOpen) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    loadLevels()
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The local governments could not be loaded.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [canOpen, loadLevels]);

  const openLocalGovernment = async (localGovernmentId) => {
    setBusy(localGovernmentId);
    setError('');
    setCentre(null);
    try {
      const data = await stateAnalyticsService.getDrilldownLocalGovernment(localGovernmentId);
      setDetail(data);
    } catch (openError) {
      setError(openError.message || 'The local government detail could not be opened.');
      setDetail(null);
    } finally {
      setBusy('');
    }
  };

  const openCentre = async (centreId) => {
    setBusy(centreId);
    setError('');
    try {
      const data = await stateAnalyticsService.getDrilldownCentre(centreId);
      setCentre(data);
    } catch (openError) {
      setError(openError.message || 'The centre detail could not be opened.');
      setCentre(null);
    } finally {
      setBusy('');
    }
  };

  if (loading) {
    return (
      <LgShell>
        <LoadingScreen message="Loading detail" />
      </LgShell>
    );
  }

  if (!canOpen) {
    return (
      <LgShell>
        <Alert tone="warning">
          The centre detail needs the right to open state detail. Ask the system admin for it.
        </Alert>
      </LgShell>
    );
  }

  return (
    <LgShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-primary-900">Drill-down</h2>
            <p className="mt-1 max-w-3xl text-sm text-primary-500">
              Go from the state totals to one local government, then to one centre and its batch
              lines. Each opening is written to the audit trail.
            </p>
          </div>
          {detail ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDetail(null);
                setCentre(null);
              }}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Back to the state
            </Button>
          ) : null}
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        {!detail ? (
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
            <div className="flex items-center gap-2 border-b border-sand-100 px-4 py-3">
              <MapPin className="h-4 w-4 text-leaf-600" aria-hidden="true" />
              <p className="text-sm font-bold text-primary-800">Local governments</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-4 py-2">Local government</th>
                    <th className="px-4 py-2">Code</th>
                    <th className="px-4 py-2">Centres</th>
                    <th className="px-4 py-2">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {(levels?.items || []).map((item) => (
                    <tr key={item.localGovernmentId}>
                      <td className="px-4 py-2 font-medium text-primary-800">{item.name}</td>
                      <td className="px-4 py-2 text-xs text-primary-500">{item.code}</td>
                      <td className="px-4 py-2">{item.centres}</td>
                      <td className="px-4 py-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy === item.localGovernmentId}
                          onClick={() => openLocalGovernment(item.localGovernmentId)}
                        >
                          <FileSearch className="h-4 w-4" aria-hidden="true" />
                          Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(levels?.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-sm text-primary-400">
                        This state has no local government yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
              {(levels?.caveats || []).join(' ')}
            </p>
          </div>
        ) : null}

        {detail && !centre ? (
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-primary-800">{detail.localGovernment.name}</p>
                  <p className="text-[11px] text-primary-400">
                    {detail.counts.withStock} of {detail.counts.centres} centres hold usable stock ·{' '}
                    {detail.counts.usableQuantity} usable units
                  </p>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-4 py-2">Centre</th>
                    <th className="px-4 py-2">Code</th>
                    <th className="px-4 py-2">Drug lines</th>
                    <th className="px-4 py-2">Usable units</th>
                    <th className="px-4 py-2">Last movement</th>
                    <th className="px-4 py-2">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {detail.centres.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2 font-medium text-primary-800">{item.name}</td>
                      <td className="px-4 py-2 text-xs text-primary-500">{item.code}</td>
                      <td className="px-4 py-2">{item.drugLines}</td>
                      <td className="px-4 py-2">{item.usableQuantity}</td>
                      <td className="px-4 py-2 text-xs text-primary-500">
                        {item.lastMovementAt ? formatDateTime(item.lastMovementAt) : 'No movement'}
                      </td>
                      <td className="px-4 py-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy === item.id}
                          onClick={() => openCentre(item.id)}
                        >
                          Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {detail.centres.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-primary-400">
                        This local government has no active centre.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
              {detail.caveats.join(' ')}
            </p>
          </div>
        ) : null}

        {centre ? (
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-100 px-4 py-3">
              <div>
                <p className="text-sm font-bold text-primary-800">{centre.centre.name}</p>
                <p className="text-[11px] text-primary-400">
                  {centre.localGovernment.name} · {centre.counts.lines} batch lines ·{' '}
                  {centre.counts.usableQuantity} usable units · {centre.counts.expiredLines} expired
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCentre(null)}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Back to the centres
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-4 py-2">Drug</th>
                    <th className="px-4 py-2">Batch</th>
                    <th className="px-4 py-2">Units</th>
                    <th className="px-4 py-2">Expiry</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Store</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {centre.lines.map((line, index) => (
                    <tr key={`${line.drugName}-${line.batchNumber}-${index}`}>
                      <td className="px-4 py-2">
                        <p className="font-medium text-primary-800">{line.drugName}</p>
                        <p className="text-[11px] text-primary-400">
                          {[line.strength, line.dosageForm].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-2 text-xs">{line.batchNumber}</td>
                      <td className="px-4 py-2">{line.quantity}</td>
                      <td className="px-4 py-2 text-xs">
                        {line.expiryDate || 'No date'}
                        {line.daysLeft !== null ? (
                          <span
                            className={`ml-1 ${
                              line.daysLeft < 0
                                ? 'text-red-600'
                                : line.daysLeft <= 30
                                  ? 'text-amber-600'
                                  : 'text-primary-400'
                            }`}
                          >
                            ({line.daysLeft} days)
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2 text-xs">{line.status}</td>
                      <td className="px-4 py-2 text-xs text-primary-500">
                        {line.locationName || '—'}
                      </td>
                    </tr>
                  ))}
                  {centre.lines.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-primary-400">
                        This centre holds no stock.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
              {centre.caveats.join(' ')}
            </p>
          </div>
        ) : null}
      </div>
    </LgShell>
  );
}
