import { BASE_URL, get, getStoredSession, post, remove } from './api.js';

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

export const listDocuments = (params = {}) =>
  get(`/lg/procurement/documents${buildQuery(params)}`);

export const uploadDocument = (payload) => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      formData.append(key, value);
    }
  });
  return post('/lg/procurement/documents', formData);
};

export const deleteDocument = (documentId) =>
  remove(`/lg/procurement/documents/${documentId}`);

export const openDocument = async (documentId) => {
  const session = getStoredSession();
  const response = await fetch(`${BASE_URL}/lg/procurement/documents/${documentId}/file`, {
    headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {}
  });
  if (!response.ok) {
    throw new Error('The file could not be opened');
  }
  const blob = await response.blob();
  window.open(URL.createObjectURL(blob), '_blank', 'noopener');
};

export const getOptions = () => get('/lg/procurement/options');

export const createDrugGroup = (payload) => post('/lg/procurement/drug-groups', payload);

export const getApprovalMatrix = () => get('/lg/procurement/approval-matrix');

export const publishApprovalMatrix = (payload) =>
  post('/lg/procurement/approval-matrix', payload);
