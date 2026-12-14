import { Clock3 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function StateRefreshStamp({ refresh, stale, staleAfterHours = 24, note }) {
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {refresh ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sand-200 bg-white px-3 py-1 font-semibold text-primary-700">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Last refresh {formatDateTime(refresh.finishedAt)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
            No refresh yet
          </span>
        )}
        {note ? <span className="text-primary-400">{note}</span> : null}
      </div>

      {stale ? (
        <div className="mt-4">
          <Alert tone="warning">
            These numbers are older than {staleAfterHours} hours. Refresh the state numbers on the State overview page
            before you use them for a decision.
          </Alert>
        </div>
      ) : null}
    </>
  );
}
