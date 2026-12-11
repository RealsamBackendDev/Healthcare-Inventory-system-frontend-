import { useCallback, useEffect, useState } from 'react';
import { FileText, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import LgShell from './LgShell.jsx';
import { formatDate, formatDateTime } from '../../utils/format.js';
import * as controlsService from '../../services/procurementControls.service.js';

const DOCUMENT_TYPES = {
  licence: 'Licence',
  price_list: 'Price list',
  evidence: 'Evidence',
  inspection: 'Inspection',
  insurance: 'Insurance',
  certificate: 'Certificate',
  other: 'Other'
};

const OWNER_TYPES = {
  vendor: 'Vendor',
  direct_purchase: 'Direct purchase',
  discrepancy: 'Discrepancy case',
  rfq: 'Request for quotation',
  inspection: 'Inspection',
  other: 'Other'
};

const ROUTES = {
  rfq: 'Award of a quotation',
  direct: 'Direct purchase'
};

const URGENCY = {
  any: 'Any case',
  urgent: 'Urgent only'
};

const SCOPES = {
  all: 'Every case',
  centre: 'One centre',
  drug_group: 'One drug group'
};

const daysUntil = (date) => {
  if (!date) {
    return null;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((new Date(`${date}T00:00:00`) - today) / 86400000);
};

const expiryClass = (date) => {
  const days = daysUntil(date);
  if (days === null) {
    return 'text-primary-500';
  }
  if (days < 0) {
    return 'font-bold text-rose-600';
  }
  if (days <= 30) {
    return 'font-bold text-amber-600';
  }
  return 'text-primary-700';
};

const blankRule = () => ({
  route: 'rfq',
  urgency: 'any',
  scopeType: 'all',
  scopeCentreId: '',
  scopeDrugGroupId: '',
  minValue: '0',
  maxValue: '',
  needsSecondPerson: true,
  approvalsRequired: '1',
  label: ''
});

export default function LgProcurementControlsPage() {
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');

  const [uploadForm, setUploadForm] = useState({
    title: '',
    documentType: 'evidence',
    ownerType: 'other',
    ownerId: '',
    expiryDate: '',
    note: ''
  });
  const [file, setFile] = useState(null);

  const [matrix, setMatrix] = useState(null);
  const [matrixLoading, setMatrixLoading] = useState(true);
  const [rules, setRules] = useState([]);
  const [matrixNote, setMatrixNote] = useState('');
  const [matrixError, setMatrixError] = useState('');

  const [options, setOptions] = useState({ centres: [], drugGroups: [], stateDrugs: [] });
  const [groupForm, setGroupForm] = useState({ name: '', drugIds: [] });
  const [groupError, setGroupError] = useState('');

  const loadDocuments = useCallback(async () => {
    setDocumentsLoading(true);
    setError('');
    try {
      const result = await controlsService.listDocuments();
      setDocuments(result?.items || []);
    } catch (loadError) {
      setDocuments([]);
      setError(loadError.message || 'The papers could not be loaded.');
    } finally {
      setDocumentsLoading(false);
    }
  }, []);

  const loadMatrix = useCallback(async () => {
    setMatrixLoading(true);
    setMatrixError('');
    try {
      const [result, loadedOptions] = await Promise.all([
        controlsService.getApprovalMatrix(),
        controlsService.getOptions()
      ]);
      setMatrix(result);
      setOptions(
        loadedOptions || { centres: [], drugGroups: [], stateDrugs: [] }
      );
      setRules(
        (result?.rules || []).map((rule) => ({
          route: rule.route,
          urgency: rule.urgency || 'any',
          scopeType: rule.scopeType || 'all',
          scopeCentreId: rule.scopeCentreId || '',
          scopeDrugGroupId: rule.scopeDrugGroupId || '',
          minValue: String(rule.minValue),
          maxValue: rule.maxValue === null ? '' : String(rule.maxValue),
          needsSecondPerson: rule.needsSecondPerson,
          approvalsRequired: String(rule.approvalsRequired),
          label: rule.label || ''
        }))
      );
    } catch (loadError) {
      setMatrixError(loadError.message || 'The approval matrix could not be loaded.');
    } finally {
      setMatrixLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
    loadMatrix();
  }, [loadDocuments, loadMatrix]);

  const uploadNow = async () => {
    setBusy('upload');
    setFormError('');
    setNotice('');
    try {
      if (!file) {
        throw new Error('Choose a file first.');
      }
      await controlsService.uploadDocument({
        ...uploadForm,
        ownerId: uploadForm.ownerId.trim() || null,
        expiryDate: uploadForm.expiryDate || null,
        note: uploadForm.note.trim() || null,
        file
      });
      setUploadForm({
        title: '',
        documentType: 'evidence',
        ownerType: 'other',
        ownerId: '',
        expiryDate: '',
        note: ''
      });
      setFile(null);
      setNotice('The paper is kept.');
      loadDocuments();
    } catch (saveError) {
      setFormError(saveError.message || 'The paper could not be kept.');
    } finally {
      setBusy('');
    }
  };

  const openFile = async (documentId) => {
    setFormError('');
    try {
      await controlsService.openDocument(documentId);
    } catch (openError) {
      setFormError(openError.message || 'The file could not be opened.');
    }
  };

  const removeDocument = async (documentId) => {
    setBusy(documentId);
    setFormError('');
    try {
      await controlsService.deleteDocument(documentId);
      setNotice('The paper is removed from the list.');
      loadDocuments();
    } catch (saveError) {
      setFormError(saveError.message || 'The paper could not be removed.');
    } finally {
      setBusy('');
    }
  };

  const toggleGroupDrug = (drugId) => {
    setGroupForm((current) => ({
      ...current,
      drugIds: current.drugIds.includes(drugId)
        ? current.drugIds.filter((id) => id !== drugId)
        : [...current.drugIds, drugId]
    }));
  };

  const saveGroup = async () => {
    setBusy('group');
    setGroupError('');
    setNotice('');
    try {
      const name = groupForm.name.trim();
      await controlsService.createDrugGroup({ name, drugIds: groupForm.drugIds });
      setGroupForm({ name: '', drugIds: [] });
      setNotice(`The drug group ${name} is kept. You can now make a rule for it.`);
      loadMatrix();
    } catch (saveError) {
      setGroupError(saveError.message || 'The drug group could not be kept.');
    } finally {
      setBusy('');
    }
  };

  const setRule = (index, field, value) => {
    setRules((current) =>
      current.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, [field]: value } : rule
      )
    );
  };

  const publishNow = async () => {
    setBusy('matrix');
    setMatrixError('');
    setNotice('');
    try {
      const result = await controlsService.publishApprovalMatrix({
        note: matrixNote.trim(),
        rules: rules.map((rule) => ({
          route: rule.route,
          urgency: rule.urgency || 'any',
          scopeType: rule.scopeType || 'all',
          scopeCentreId: rule.scopeType === 'centre' ? rule.scopeCentreId || null : null,
          scopeDrugGroupId:
            rule.scopeType === 'drug_group' ? rule.scopeDrugGroupId || null : null,
          minValue: Number(rule.minValue || 0),
          maxValue: rule.maxValue === '' ? null : Number(rule.maxValue),
          needsSecondPerson: Boolean(rule.needsSecondPerson),
          approvalsRequired: Number(rule.approvalsRequired || 0),
          label: rule.label.trim() || null
        }))
      });
      setMatrix(result);
      setMatrixNote('');
      setNotice(`Approval matrix version ${result.version} is now in use.`);
      loadMatrix();
    } catch (saveError) {
      setMatrixError(saveError.message || 'The matrix could not be published.');
    } finally {
      setBusy('');
    }
  };

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">
              Papers and approvals
            </h1>
            <p className="mt-1 text-sm text-primary-600">
              Keep vendor papers and the evidence for a purchase, with the date each paper runs out.
              The approval matrix says who must approve an award or a direct purchase.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadDocuments} loading={documentsLoading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        <section className="surface space-y-3 p-4">
          <p className="text-sm font-bold text-primary-900">Keep a paper</p>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              label="Title"
              value={uploadForm.title}
              onChange={(event) =>
                setUploadForm((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="For example: Mainland Pharmacy licence 2027"
            />
            <div>
              <label className="field-label" htmlFor="paper-type">
                Kind of paper
              </label>
              <select
                id="paper-type"
                className="field"
                value={uploadForm.documentType}
                onChange={(event) =>
                  setUploadForm((current) => ({ ...current, documentType: event.target.value }))
                }
              >
                {Object.entries(DOCUMENT_TYPES).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="paper-owner">
                What it belongs to
              </label>
              <select
                id="paper-owner"
                className="field"
                value={uploadForm.ownerType}
                onChange={(event) =>
                  setUploadForm((current) => ({ ...current, ownerType: event.target.value }))
                }
              >
                {Object.entries(OWNER_TYPES).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Record id (optional)"
              value={uploadForm.ownerId}
              onChange={(event) =>
                setUploadForm((current) => ({ ...current, ownerId: event.target.value }))
              }
              placeholder="Leave empty when the paper stands alone"
            />
            <Input
              label="Runs out on (optional)"
              type="date"
              value={uploadForm.expiryDate}
              onChange={(event) =>
                setUploadForm((current) => ({ ...current, expiryDate: event.target.value }))
              }
            />
            <Input
              label="Note (optional)"
              value={uploadForm.note}
              onChange={(event) =>
                setUploadForm((current) => ({ ...current, note: event.target.value }))
              }
              placeholder="For example: seen at the vendor office"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="paper-file">
              File (PDF, picture, Word or spreadsheet, up to 5 MB)
            </label>
            <input
              id="paper-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              className="block w-full text-xs text-primary-700"
            />
          </div>
          {formError ? <Alert variant="error">{formError}</Alert> : null}
          <Button
            size="sm"
            onClick={uploadNow}
            loading={busy === 'upload'}
            disabled={!file || uploadForm.title.trim().length < 3}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Keep the paper
          </Button>
        </section>

        {documents.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">No paper is kept yet.</p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Kind</th>
                  <th className="px-3 py-2">Belongs to</th>
                  <th className="px-3 py-2">Runs out</th>
                  <th className="px-3 py-2">Kept</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id} className="border-t border-sand-200">
                    <td className="px-3 py-2">
                      <span className="block font-semibold text-primary-900">{document.title}</span>
                      <span className="block text-[10px] text-primary-500">
                        {document.fileName}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {DOCUMENT_TYPES[document.documentType] || document.documentType}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {document.vendorName ||
                        OWNER_TYPES[document.ownerType] ||
                        document.ownerType}
                    </td>
                    <td className={`px-3 py-2 ${expiryClass(document.expiryDate)}`}>
                      {document.expiryDate ? formatDate(document.expiryDate) : '-'}
                      {document.expiryDate && daysUntil(document.expiryDate) < 0
                        ? ' (run out)'
                        : ''}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {formatDateTime(document.createdAt)}
                      {document.uploadedByName ? ` · ${document.uploadedByName}` : ''}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => openFile(document.id)}>
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          Open
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => removeDocument(document.id)}
                          loading={busy === document.id}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <section className="surface space-y-3 p-4">
          <div>
            <p className="text-sm font-bold text-primary-900">Approval matrix</p>
            <p className="text-[11px] text-primary-500">
              {matrixLoading
                ? 'Loading...'
                : matrix
                  ? `Version ${matrix.version}${matrix.isDefault ? ' (the first rule, not yet published)' : ''}${
                      matrix.publishedByName ? ` · published by ${matrix.publishedByName}` : ''
                    }${matrix.note ? ` · ${matrix.note}` : ''}`
                  : 'Not loaded'}
            </p>
          </div>
          {matrixError ? <Alert variant="error">{matrixError}</Alert> : null}
          <div className="space-y-2">
            {rules.map((rule, index) => (
              <div key={index} className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-8">
                <select
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                  value={rule.route}
                  onChange={(event) => setRule(index, 'route', event.target.value)}
                >
                  {Object.entries(ROUTES).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                  value={rule.urgency}
                  onChange={(event) => setRule(index, 'urgency', event.target.value)}
                >
                  {Object.entries(URGENCY).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                  value={rule.scopeType}
                  onChange={(event) => setRule(index, 'scopeType', event.target.value)}
                >
                  {Object.entries(SCOPES).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
                {rule.scopeType === 'centre' ? (
                  <select
                    className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                    value={rule.scopeCentreId}
                    onChange={(event) => setRule(index, 'scopeCentreId', event.target.value)}
                  >
                    <option value="">Pick a centre</option>
                    {(options.centres || []).map((centre) => (
                      <option key={centre.id} value={centre.id}>
                        {centre.name}
                      </option>
                    ))}
                  </select>
                ) : null}
                {rule.scopeType === 'drug_group' ? (
                  <select
                    className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                    value={rule.scopeDrugGroupId}
                    onChange={(event) =>
                      setRule(index, 'scopeDrugGroupId', event.target.value)
                    }
                  >
                    <option value="">Pick a drug group</option>
                    {(options.drugGroups || []).map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                ) : null}
                <input
                  type="number"
                  min="0"
                  value={rule.minValue}
                  onChange={(event) => setRule(index, 'minValue', event.target.value)}
                  placeholder="From"
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-right text-xs"
                />
                <input
                  type="number"
                  min="0"
                  value={rule.maxValue}
                  onChange={(event) => setRule(index, 'maxValue', event.target.value)}
                  placeholder="Up to (empty = no top)"
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-right text-xs"
                />
                <input
                  type="number"
                  min="0"
                  max="3"
                  value={rule.approvalsRequired}
                  onChange={(event) => setRule(index, 'approvalsRequired', event.target.value)}
                  placeholder="Approvals"
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-right text-xs"
                />
                <label className="flex items-center gap-1 text-[11px] text-primary-700">
                  <input
                    type="checkbox"
                    checked={rule.needsSecondPerson}
                    onChange={(event) => setRule(index, 'needsSecondPerson', event.target.checked)}
                  />
                  Second person
                </label>
                <input
                  value={rule.label}
                  onChange={(event) => setRule(index, 'label', event.target.value)}
                  placeholder="What the rule means"
                  className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setRules((current) => [...current, blankRule()])}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add a rule
          </Button>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              label="Why the matrix changes"
              value={matrixNote}
              onChange={(event) => setMatrixNote(event.target.value)}
              placeholder="For example: awards above 5 million need two approvals"
            />
            <div className="flex items-end">
              <Button
                size="sm"
                onClick={publishNow}
                loading={busy === 'matrix'}
                disabled={matrixNote.trim().length < 3 || rules.length === 0}
              >
                Publish a new version
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-primary-500">
            A new version never changes the old one. The value on an award uses the newest
            version. An urgent rule wins over a rule for any case, and a rule for one centre or
            one drug group wins over a rule for every case. Rules of the same kind must meet, not
            overlap.
          </p>
        </section>

        <section className="surface space-y-3 p-4">
          <div>
            <p className="text-sm font-bold text-primary-900">Drug groups</p>
            <p className="text-[11px] text-primary-500">
              A drug group is a named set of drugs from the state catalogue. A matrix rule can
              cover one group, so only the orders that hold a drug of that group follow it.
            </p>
          </div>

          {(options.drugGroups || []).length === 0 ? (
            <p className="text-xs text-primary-600">No drug group is kept yet.</p>
          ) : (
            <ul className="space-y-1">
              {(options.drugGroups || []).map((group) => (
                <li
                  key={group.id}
                  className="rounded-lg border border-sand-200 px-2 py-1.5 text-xs"
                >
                  <span className="font-semibold text-primary-900">{group.name}</span>
                  <span className="text-primary-500"> · {group.drugCount} drug(s)</span>
                  <span className="block text-[10px] text-primary-500">
                    {(group.drugs || []).map((drug) => drug.name).join(', ')}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="grid gap-2 md:grid-cols-2">
            <Input
              label="New group name"
              value={groupForm.name}
              onChange={(event) =>
                setGroupForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="For example: Antimalarials"
            />
            <div className="flex items-end text-[11px] text-primary-600">
              {groupForm.drugIds.length} drug(s) picked
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto rounded-lg border border-sand-200 p-2">
            {(options.stateDrugs || []).length === 0 ? (
              <p className="text-[11px] text-primary-500">The state catalogue is empty.</p>
            ) : (
              <div className="grid gap-1 sm:grid-cols-2">
                {(options.stateDrugs || []).map((drug) => (
                  <label
                    key={drug.id}
                    className="flex items-center gap-2 text-xs text-primary-800"
                  >
                    <input
                      type="checkbox"
                      checked={groupForm.drugIds.includes(drug.id)}
                      onChange={() => toggleGroupDrug(drug.id)}
                    />
                    <span>
                      {drug.name}
                      {drug.strength ? ` ${drug.strength}` : ''}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
          {groupError ? <Alert variant="error">{groupError}</Alert> : null}
          <Button
            size="sm"
            onClick={saveGroup}
            loading={busy === 'group'}
            disabled={groupForm.name.trim().length < 3 || groupForm.drugIds.length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Keep the drug group
          </Button>
        </section>
      </div>
    </LgShell>
  );
}
