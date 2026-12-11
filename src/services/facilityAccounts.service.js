import { BASE_URL, ApiError, get, getStoredSession } from './api.js';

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
    throw new ApiError(message, { status: response.status, code: 'PDF_FAILED' });
  }

  return response.blob();
};

export const getBalances = () => get('/lg/facility-accounts');

export const getInvoice = (invoiceId) => get(`/lg/facility-accounts/invoices/${invoiceId}`);

export const getStatement = (centreId) =>
  fetchPdf(
    `/lg/facility-accounts/statement?centreId=${encodeURIComponent(centreId)}`,
    'The facility statement could not be printed.'
  );

export const getMyAccount = () => get('/facility-account');

export const getMyInvoice = (invoiceId) => get(`/facility-account/invoices/${invoiceId}`);
