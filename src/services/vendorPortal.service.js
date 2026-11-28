import { get, patch, post } from './api.js';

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

export const listRequests = (params = {}) => get(`/vendor/requests${buildQuery(params)}`);

export const getRequest = (requestId) => get(`/vendor/requests/${requestId}`);

export const acceptRequest = (requestId) => post(`/vendor/requests/${requestId}/accept`);

export const respondRequest = (requestId, payload) =>
  post(`/vendor/requests/${requestId}/respond`, payload);

export const declineRequest = (requestId, reason) =>
  post(`/vendor/requests/${requestId}/decline`, { reason });
