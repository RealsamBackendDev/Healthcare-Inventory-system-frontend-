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

export const listRequests = (params = {}) => get(`/lg/vendor-requests${buildQuery(params)}`);

export const listCandidates = () => get('/lg/vendor-requests/candidates');

export const getRequest = (requestId) => get(`/lg/vendor-requests/${requestId}`);

export const createRequest = (payload) => post('/lg/vendor-requests', payload);

export const sendRequest = (requestId) => post(`/lg/vendor-requests/${requestId}/send`);

export const cancelRequest = (requestId, reason) =>
  post(`/lg/vendor-requests/${requestId}/cancel`, { reason });

export const removeRequestItem = (requestId, itemId) =>
  remove(`/lg/vendor-requests/${requestId}/items/${itemId}`);
