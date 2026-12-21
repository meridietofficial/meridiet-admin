import axios from "../helpers/api/instance";

const base = "admin/franchise-enquiries";

export const listEnquiries = (query = "") =>
  axios.get(`${base}${query ? `?${query}` : ""}`);

export const getEnquiry = (id) =>
  axios.get(`${base}/${id}`);

export const updateStatus = (id, body) =>
  axios.patch(`${base}/${id}/status`, body);
