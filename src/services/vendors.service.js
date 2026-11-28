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

export const listVendors = (params = {}) => get(`/lg/vendors${buildQuery(params)}`);

export const getVendor = (vendorId) => get(`/lg/vendors/${vendorId}`);

export const createVendor = (payload) => post('/lg/vendors', payload);

export const updateVendor = (vendorId, payload) => patch(`/lg/vendors/${vendorId}`, payload);

export const screenVendor = (vendorId, payload) => post(`/lg/vendors/${vendorId}/screen`, payload);

export const registerVendor = (vendorId, payload) => post(`/lg/vendors/${vendorId}/register`, payload);

export const changeVendorStatus = (vendorId, payload) => post(`/lg/vendors/${vendorId}/status`, payload);
