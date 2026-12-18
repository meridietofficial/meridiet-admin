import axiosInstance from "../helpers/api/instance";

const BASE = "admin/gym-owners";

const gymOwnerService = {
  list:         (params)        => axiosInstance.get(`${BASE}?${params}`),
  get:          (id)            => axiosInstance.get(`${BASE}/${id}`),
  verify:       (id)            => axiosInstance.post(`${BASE}/${id}/verify`),
  recharge:     (id, amount)    => axiosInstance.post(`${BASE}/${id}/recharge`, { amount }),
  toggleActive: (id)            => axiosInstance.patch(`${BASE}/${id}/toggle-active`),
  delete:       (id)            => axiosInstance.delete(`${BASE}/${id}`),
};

export default gymOwnerService;
