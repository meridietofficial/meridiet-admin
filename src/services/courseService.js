import axiosInstance from "../helpers/api/instance";

const BASE = "admin/course";

const courseService = {
  stats:               ()          => axiosInstance.get(`${BASE}/stats`),
  enquiries:           (params)    => axiosInstance.get(`${BASE}/enquiries?${params}`),
  getEnquiry:          (id)        => axiosInstance.get(`${BASE}/enquiries/${id}`),
  updateEnquiryStatus: (id, body)  => axiosInstance.patch(`${BASE}/enquiries/${id}/status`, body),
  enrollments:         (params)    => axiosInstance.get(`${BASE}/enrollments?${params}`),
  getEnrollment:       (id)        => axiosInstance.get(`${BASE}/enrollments/${id}`),
  // Courses CRUD
  listCourses:         ()          => axiosInstance.get("admin/courses"),
  getCourse:           (id)        => axiosInstance.get(`admin/courses/${id}`),
  createCourse:        (body)      => axiosInstance.post("admin/courses", body),
  updateCourse:        (id, body)  => axiosInstance.patch(`admin/courses/${id}`, body),
  deleteCourse:        (id)        => axiosInstance.delete(`admin/courses/${id}`),
  toggleCourse:        (id)        => axiosInstance.patch(`admin/courses/${id}/toggle`),
  // Course Lectures (send FormData so a ppt_file can be included)
  listLectures:    (courseId)           => axiosInstance.get(`admin/courses/${courseId}/lectures`),
  createLecture:   (courseId, formData) => axiosInstance.post(`admin/courses/${courseId}/lectures`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  updateLecture:   (courseId, id, formData) => axiosInstance.patch(`admin/courses/${courseId}/lectures/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  deleteLecture:   (courseId, id)       => axiosInstance.delete(`admin/courses/${courseId}/lectures/${id}`),
  toggleLecture:   (courseId, id)       => axiosInstance.patch(`admin/courses/${courseId}/lectures/${id}/toggle`),
};

export default courseService;
