import { BASE_URL, ApiError, get, getStoredSession, patch, post, remove } from './api.js';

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

export const listRequests = (params = {}) => get(`/lg/vendor-requests${buildQuery(params)}`);

export const listCandidates = () => get('/lg/vendor-requests/candidates');

export const getRequest = (requestId) => get(`/lg/vendor-requests/${requestId}`);

export const createRequest = (payload) => post('/lg/vendor-requests', payload);

export const createFromRequisition = (payload) =>
  post('/lg/vendor-requests/from-requisition', payload);

export const sendFromConsolidation = (payload) =>
  post('/lg/vendor-requests/from-consolidation', payload);

export const sendRequest = (requestId) => post(`/lg/vendor-requests/${requestId}/send`);

export const cancelRequest = (requestId, reason) =>
  post(`/lg/vendor-requests/${requestId}/cancel`, { reason });

export const removeRequestItem = (requestId, itemId) =>
  remove(`/lg/vendor-requests/${requestId}/items/${itemId}`);

export const receiveRequest = (requestId, payload) =>
  post(`/lg/vendor-requests/${requestId}/receipts`, payload);

export const closeShortRequest = (requestId, reason) =>
  post(`/lg/vendor-requests/${requestId}/close-short`, { reason });

export const listPurchaseOrders = () => get('/lg/vendor-requests/purchase-orders');

export const getPurchaseOrder = (poId) =>
  get(`/lg/vendor-requests/purchase-orders/${poId}`);

export const amendPurchaseOrder = (poId, payload) =>
  post(`/lg/vendor-requests/purchase-orders/${poId}/amend`, payload);

export const changePurchaseOrderQuantities = (poId, payload) =>
  post(`/lg/vendor-requests/purchase-orders/${poId}/quantities`, payload);

export const cancelPurchaseOrder = (poId, reason) =>
  post(`/lg/vendor-requests/purchase-orders/${poId}/cancel`, { reason });

export const closePurchaseOrder = (poId, note) =>
  post(`/lg/vendor-requests/purchase-orders/${poId}/close`, { note });

export const decideDeliveryDate = (scheduleId, decision, note) =>
  post(`/lg/vendor-requests/purchase-orders/delivery-dates/${scheduleId}/decide`, {
    decision,
    note
  });

export const getRequestPurchaseOrder = (requestId) =>
  get(`/lg/vendor-requests/${requestId}/purchase-order`);

export const listRfqs = () => get('/lg/vendor-requests/rfqs');

export const getRfq = (rfqId) => get(`/lg/vendor-requests/rfqs/${rfqId}`);

export const createRfq = (payload) => post('/lg/vendor-requests/rfqs', payload);

export const awardRfq = (rfqId, payload) =>
  post(`/lg/vendor-requests/rfqs/${rfqId}/award`, payload);

export const cancelRfq = (rfqId, reason) =>
  post(`/lg/vendor-requests/rfqs/${rfqId}/cancel`, { reason });

export const listDirectPurchases = () => get('/lg/vendor-requests/direct-purchases');

export const getDirectPurchase = (directId) =>
  get(`/lg/vendor-requests/direct-purchases/${directId}`);

export const createDirectPurchase = (payload) =>
  post('/lg/vendor-requests/direct-purchases', payload);

export const approveDirectPurchase = (directId, note) =>
  post(`/lg/vendor-requests/direct-purchases/${directId}/approve`, { note });

export const rejectDirectPurchase = (directId, note) =>
  post(`/lg/vendor-requests/direct-purchases/${directId}/reject`, { note });

export const cancelDirectPurchase = (directId, reason) =>
  post(`/lg/vendor-requests/direct-purchases/${directId}/cancel`, { reason });

export const listDiscrepancyCases = (params = {}) =>
  get(`/lg/vendor-requests/discrepancies${buildQuery(params)}`);

export const getDiscrepancyCase = (caseId) =>
  get(`/lg/vendor-requests/discrepancies/${caseId}`);

export const createDiscrepancyCase = (payload) =>
  post('/lg/vendor-requests/discrepancies', payload);

export const listVendorPerformance = () =>
  get('/lg/vendor-requests/vendor-performance');

export const getVendorPerformance = (vendorId) =>
  get(`/lg/vendor-requests/vendor-performance/${vendorId}`);

export const resolveDiscrepancyCase = (caseId, payload) =>
  post(`/lg/vendor-requests/discrepancies/${caseId}/resolve`, payload);

// The whole vendor request list as a file: csv, xlsx or pdf.
export const downloadRequestsReport = async (params = {}, format = 'csv') => {
  const session = getStoredSession();
  const response = await fetch(
    `${BASE_URL}/lg/vendor-requests/report${buildQuery({ ...params, format })}`,
    {
      headers: {
        Authorization: session?.token ? `Bearer ${session.token}` : '',
        Accept: '*/*'
      }
    }
  );

  if (!response.ok) {
    let message = 'The report could not be downloaded.';
    try {
      const payload = await response.json();
      message = payload?.error?.message || message;
    } catch (error) {
      message = message;
    }
    throw new ApiError(message, { status: response.status, code: 'REPORT_DOWNLOAD_FAILED' });
  }

  return response.blob();
};

export const approveRequest = (requestId) =>
  post(`/lg/vendor-requests/${requestId}/approve`);

export const rejectRequest = (requestId, reason) =>
  post(`/lg/vendor-requests/${requestId}/reject`, { reason });

export const getApprovalSetting = () => get('/lg/vendor-requests/approval-setting');

export const updateApprovalSetting = (value) =>
  patch('/lg/vendor-requests/approval-setting', { value });
