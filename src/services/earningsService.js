import axiosInstance from "../helpers/api/instance";

const BASE = "admin/earnings";

const earningsService = {
  list:                          (params) => axiosInstance.get(`${BASE}?${params}`),
  markRegistrationPaid:          (id)     => axiosInstance.post(`${BASE}/registrations/${id}/mark-paid`),
  markGymOwnerRegistrationPaid:  (id)     => axiosInstance.post(`${BASE}/gym-owner-registrations/${id}/mark-paid`),
};

export default earningsService;
