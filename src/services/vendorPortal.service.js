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
