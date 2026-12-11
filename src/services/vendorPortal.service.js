import { BASE_URL, ApiError, get, getStoredSession, patch, post } from './api.js';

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

export const getProfile = () => get('/vendor/profile');

export const listStock = (params = {}) => get(`/vendor/stock${buildQuery(params)}`);

export const searchDrugs = (params = {}) => get(`/vendor/drugs${buildQuery(params)}`);

export const createStock = (payload) => post('/vendor/stock', payload);

export const updateStock = (stockId, payload) => patch(`/vendor/stock/${stockId}`, payload);

export const submitForScreening = () => post('/vendor/submit');

export const listVendorDrugs = (params = {}) => get(`/vendor/vendor-drugs${buildQuery(params)}`);

export const createVendorDrug = (payload) => post('/vendor/vendor-drugs', payload);

export const updateVendorDrug = (drugId, payload) => patch(`/vendor/vendor-drugs/${drugId}`, payload);

export const listGrns = (params = {}) => get(`/vendor/grns${buildQuery(params)}`);

export const getGrn = (grnId) => get(`/vendor/grns/${grnId}`);

export const createGrn = (payload) => post('/vendor/grns', payload);

export const listInvoiceStock = () => get('/vendor/invoices/stock');
export const listLogisticians = () => get('/vendor/local-governments');
export const getSupplyReport = (params = {}) =>
  get(`/vendor/invoices/supply-report${buildQuery(params)}`);
export const listSupplyDays = (params = {}) =>
  get(`/vendor/invoices/supply-days${buildQuery(params)}`);
export const createSupplyInvoice = (payload) => post('/vendor/invoices/from-supply', payload);
export const listInvoices = (params = {}) => get(`/vendor/invoices${buildQuery(params)}`);
export const getInvoice = (invoiceId) => get(`/vendor/invoices/${invoiceId}`);
export const createInvoice = (payload) => post('/vendor/invoices', payload);
export const getBalances = () => get('/vendor/invoices/balances');
export const recordInvoicePayment = (invoiceId, payload) =>
  post(`/vendor/invoices/${invoiceId}/payments`, payload);
export const voidInvoicePayment = (invoiceId, paymentId, payload = {}) =>
  post(`/vendor/invoices/${invoiceId}/payments/${paymentId}/void`, payload);
export const updateInvoiceDueDate = (invoiceId, dueDate) =>
  patch(`/vendor/invoices/${invoiceId}`, { dueDate });

const fetchPdf = async (path, fallbackMessage) => {
  const session = getStoredSession();
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      Authorization: session?.token ? `Bearer ${session.token}` : '',
      Accept: 'application/pdf'
    }
  });

  if (!response.ok) {
    let message = fallbackMessage;
    try {
      const payload = await response.json();
      message = payload?.error?.message || message;
    } catch (error) {
      message = message;
    }
    throw new ApiError(message, { status: response.status, code: 'DOCUMENT_FAILED' });
  }

  return response.blob();
};

export const downloadReturnNote = (returnId) =>
  fetchPdf(`/vendor/returns/${returnId}/delivery-note`, 'The delivery note could not be printed.');

export const downloadPaymentReceipt = (invoiceId, paymentId) =>
  fetchPdf(
    `/vendor/invoices/${invoiceId}/payments/${paymentId}/receipt`,
    'The payment receipt could not be printed.'
  );

export const downloadStatement = () =>
  fetchPdf('/vendor/invoices/statement', 'The statement could not be printed.');

export const listDispatchStock = () => get('/vendor/dispatch-stock');
export const listDispatches = (params = {}) => get(`/vendor/dispatches${buildQuery(params)}`);
export const createDispatch = (payload) => post('/vendor/dispatches', payload);

export const listRfqs = () => get('/vendor/rfqs');

export const getRfq = (rfqId) => get(`/vendor/rfqs/${rfqId}`);

export const submitQuotation = (rfqId, payload) =>
  post(`/vendor/rfqs/${rfqId}/quotation`, payload);

export const listRequests = (params = {}) => get(`/vendor/requests${buildQuery(params)}`);
export const getRequest = (requestId) => get(`/vendor/requests/${requestId}`);

export const acceptRequest = (requestId) => post(`/vendor/requests/${requestId}/accept`);

export const acknowledgePurchaseOrder = (requestId, payload) =>
  post(`/vendor/requests/${requestId}/purchase-order/acknowledge`, payload);

export const requestDeliveryDate = (requestId, payload) =>
  post(`/vendor/requests/${requestId}/purchase-order/delivery-date`, payload);

export const respondRequest = (requestId, payload) =>
  post(`/vendor/requests/${requestId}/respond`, payload);

export const dispatchRequest = (requestId, payload) =>
  post(`/vendor/requests/${requestId}/dispatch`, payload);

export const declineRequest = (requestId, reason) =>
  post(`/vendor/requests/${requestId}/decline`, { reason });

export const listReturns = () => get('/vendor/returns');
export const receiveReturn = (returnId, payload = {}) =>
  post(`/vendor/returns/${returnId}/receive`, payload);
export const sendReturnBack = (returnId, payload = {}) =>
  post(`/vendor/returns/${returnId}/send-back`, payload);

export const getReportOverview = (params = {}) =>
  get(`/vendor/reports/overview${buildQuery(params)}`);

export const getReport = (reportType, params = {}) =>
  get(`/vendor/reports/${reportType}${buildQuery(params)}`);
