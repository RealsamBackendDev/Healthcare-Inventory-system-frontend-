import { useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { formatCurrency, formatDate, formatQuantity } from '../../../utils/format.js';

const AUTO_DISMISS_MS = 7000;

export default function DispenseResult({ result, onDismiss }) {
  useEffect(() => {
    if (!result) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      onDismiss();
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [result, onDismiss]);

  if (!result) {
    return null;
  }

  return (
    <div className="surface border-leaf-200 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-leaf-50 text-primary-700">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-primary-900">
            Dispensed on {result.dispensing.reference}
          </p>
          <p className="text-xs text-primary-500">
            {result.allocations.length} batch allocation
            {result.allocations.length === 1 ? '' : 's'} · recorded by{' '}
            {result.dispensing.createdByName}
          </p>
          <p className="text-[11px] text-primary-400">Closes on its own in a few seconds.</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg px-2 py-1 text-xs font-semibold text-primary-600 transition hover:bg-primary-50"
        >
          Dismiss
        </button>
      </div>

      <ul className="mt-3 divide-y divide-sand-100 rounded-xl border border-sand-200">
        {result.allocations.map((allocation) => (
          <li
            key={`${allocation.batchId}-${allocation.drugId}`}
            className="flex items-center gap-3 px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-primary-900">
                {allocation.drugName}
              </p>
              <p className="text-xs text-primary-500">
                Batch {allocation.batchNumber} · expiry {formatDate(allocation.expiryDate)}
                {allocation.unitPrice === null
                  ? ''
                  : ` · ${formatCurrency(allocation.unitPrice)} each`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold text-primary-800">
                -{formatQuantity(allocation.quantity)}
              </p>
              {allocation.sellingValue === null ? null : (
                <p className="text-[11px] text-primary-500">
                  {formatCurrency(allocation.sellingValue)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {result.totals ? (
        <div className="mt-2 flex items-center justify-between rounded-xl bg-primary-50 px-3 py-2">
          <span className="text-xs font-semibold text-primary-600">Receipt total</span>
          <span className="text-sm font-bold text-primary-900">
            {formatCurrency(result.totals.value)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
