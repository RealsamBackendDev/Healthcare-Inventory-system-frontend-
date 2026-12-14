import { get, post, remove } from './api.js';

const buildQuery = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, value);
    }
  });
  const query = search.toString();
  return query ? `?${query}` : '';
};

export const getOverview = () => get('/state/analytics/overview');

export const getProcurementPipeline = () => get('/state/analytics/procurement-pipeline');

export const getLgComparison = (params) => get(`/state/analytics/lg-comparison${buildQuery(params)}`);

export const getShortages = () => get('/state/analytics/shortages');

export const getConsumption = (params) => get(`/state/analytics/consumption${buildQuery(params)}`);

export const getFulfilment = (params) => get(`/state/analytics/fulfilment${buildQuery(params)}`);

export const getExpiryRisk = (params) => get(`/state/analytics/expiry-risk${buildQuery(params)}`);

export const getExcessStock = (params) => get(`/state/analytics/excess${buildQuery(params)}`);

export const getDataQuality = (params) => get(`/state/analytics/data-quality${buildQuery(params)}`);

export const listForecastRuns = () => get('/state/analytics/forecast-jobs');

export const getForecastRun = (runId) => get(`/state/analytics/forecast-jobs/${runId}`);

export const runForecast = (payload = {}) => post('/state/analytics/forecast-jobs', payload);

export const saveForecastOverride = (runId, payload) =>
  post(`/state/analytics/forecast-jobs/${runId}/overrides`, payload);

export const getAdvice = () => get('/state/analytics/recommendations');

export const generateAdvice = (payload = {}) => post('/state/analytics/recommendations', payload);

export const decideRecommendation = (recommendationId, payload) =>
  post(`/state/analytics/recommendations/${recommendationId}/decision`, payload);

export const getAlerts = (params) => get(`/state/alerts${buildQuery(params)}`);

export const scanAlerts = () => post('/state/alerts/scan');

export const acknowledgeAlert = (alertId, payload = {}) =>
  post(`/state/alerts/${alertId}/acknowledge`, payload);

export const assignAlert = (alertId, payload) => post(`/state/alerts/${alertId}/assign`, payload);

export const snoozeAlert = (alertId, payload) => post(`/state/alerts/${alertId}/snooze`, payload);

export const escalateAlert = (alertId, payload) => post(`/state/alerts/${alertId}/escalate`, payload);

export const resolveAlert = (alertId, payload) => post(`/state/alerts/${alertId}/resolve`, payload);

export const getCoordinationRequests = (params) =>
  get(`/state/coordination-requests${buildQuery(params)}`);

export const createCoordinationRequest = (payload) => post('/state/coordination-requests', payload);

export const closeCoordinationRequest = (requestId, payload) =>
  post(`/state/coordination-requests/${requestId}/close`, payload);

export const getCoordinationInbox = () => get('/state/coordination-requests/inbox');

export const respondToCoordinationRequest = (requestId, payload) =>
  post(`/state/coordination-requests/${requestId}/respond`, payload);

export const getScenarios = () => get('/state/scenarios');

export const getScenarioOptions = () => get('/state/scenarios/options');

export const getScenario = (scenarioId) => get(`/state/scenarios/${scenarioId}`);

export const createScenario = (payload) => post('/state/scenarios', payload);

export const addScenarioAllocation = (scenarioId, payload) =>
  post(`/state/scenarios/${scenarioId}/allocations`, payload);

export const runScenario = (scenarioId) => post(`/state/scenarios/${scenarioId}/run`);

export const getThresholds = () => get('/state/thresholds');

export const createThreshold = (payload) => post('/state/thresholds', payload);

export const approveThreshold = (thresholdId) =>
  post(`/state/thresholds/${thresholdId}/approve`);

export const getAuditEvents = (params) =>
  get(`/state/audit-events${buildQuery(params)}`);

export const getReports = () => get('/state/reports');

export const getReport = (key, params) => get(`/state/reports/${key}${buildQuery(params)}`);

export const recordReportExport = (key, payload = {}) =>
  post(`/state/reports/${key}/export`, payload);

export const getSavedReportFilters = () => get('/state/reports/saved-filters');

export const saveReportFilter = (payload = {}) => post('/state/reports/saved-filters', payload);

export const removeSavedReportFilter = (filterId) =>
  remove(`/state/reports/saved-filters/${filterId}`);

export const getReadModel = () => get('/state/read-model');

export const getDrilldownLocalGovernments = () => get('/state/drilldown/local-governments');

export const getDrilldownLocalGovernment = (localGovernmentId) =>
  get(`/state/drilldown/local-governments/${localGovernmentId}`);

export const getDrilldownCentre = (centreId) => get(`/state/drilldown/centres/${centreId}`);

export const getDrugs = (params) => get(`/state/drugs${buildQuery(params)}`);

export const getDrugDetail = (key, params) =>
  get(`/state/drugs/${encodeURIComponent(key)}${buildQuery(params)}`);

export const getPilotReadiness = () => get('/state/pilot/readiness');

export const getPilotAccess = () => get('/state/pilot/access');

export const getPilotDataQuality = (params) =>
  get(`/state/pilot/data-quality${buildQuery(params)}`);

export const getPilotMonitoring = () => get('/state/pilot/monitoring');

export const savePilotCheck = (payload) => post('/state/pilot/checks', payload);

export const setPilotStatus = (payload) => post('/state/pilot/status', payload);

export const getDefinitions = () => get('/state/analytics/definitions');

export const refresh = (payload = {}) => post('/state/analytics/refresh', payload);
