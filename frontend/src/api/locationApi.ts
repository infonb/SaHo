import { apiClient } from './client';

export const getStates = async () => {
  const res = await apiClient.get('/locations/states');
  return res.data ?? [];
};

export const getDistricts = async (stateId: number) => {
  const res = await apiClient.get(`/locations/districts/${stateId}`);
  return res.data ?? [];
};

export const getMandals = async (districtId: number) => {
  const res = await apiClient.get(`/locations/mandals/${districtId}`);
  return res.data ?? [];
};

export const getSchoolsByMandal = async (mandalId: number) => {
  const res = await apiClient.get(`/locations/schools/${mandalId}`);
  return res.data ?? [];
};

export const getAllSchools = async () => {
  const res = await apiClient.get('/locations/schools');
  return res.data ?? [];
};
