import { apiClient } from './api.js';

export async function fetchPublicPresidents({ signal } = {}) {
  const response = await apiClient.get('/presidents/public', {
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function fetchPublicCommittee({ signal } = {}) {
  const response = await apiClient.get('/committee/public', {
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function listPersons({ signal } = {}) {
  const response = await apiClient.get('/presidents/persons', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createPerson(payload, { signal } = {}) {
  const response = await apiClient.post('/presidents/persons', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updatePerson(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/presidents/persons/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deletePerson(id, { signal } = {}) {
  const response = await apiClient.delete(`/presidents/persons/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function listPresidentTenures({ signal } = {}) {
  const response = await apiClient.get('/presidents/tenures', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createPresidentTenure(payload, { signal } = {}) {
  const response = await apiClient.post('/presidents/tenures', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updatePresidentTenure(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/presidents/tenures/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deletePresidentTenure(id, { signal } = {}) {
  const response = await apiClient.delete(`/presidents/tenures/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function listCommitteeTerms({ signal } = {}) {
  const response = await apiClient.get('/committee/terms', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createCommitteeTerm(payload, { signal } = {}) {
  const response = await apiClient.post('/committee/terms', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updateCommitteeTerm(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/committee/terms/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function listCommitteeMemberships(committeeTermId, { signal } = {}) {
  const params = committeeTermId ? { committeeTermId } : {};
  const response = await apiClient.get('/committee/memberships', {
    params,
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createCommitteeMembership(payload, { signal } = {}) {
  const response = await apiClient.post('/committee/memberships', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updateCommitteeMembership(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/committee/memberships/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deleteCommitteeMembership(id, { signal } = {}) {
  const response = await apiClient.delete(`/committee/memberships/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
