const API_BASE_URL = process.env.REACT_APP_API_URL || "";

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.detail || data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

const jsonRequest = (method, body) => ({
  method,
  body: JSON.stringify(body),
});

export const register = (details) => request("/auth/register", jsonRequest("POST", details));
export const login = (credentials) => request("/auth/login", jsonRequest("POST", credentials));
export const logout = () => request("/auth/logout", { method: "POST" });
export const getCurrentUser = () => request("/auth/me");
export const getProfile = () => request("/profile");
export const updateProfile = (profile) => request("/profile", jsonRequest("PATCH", profile));

export async function uploadProfilePhoto(file) {
  const body = new FormData();
  body.append("photo", file);
  return request("/profile/photo", { method: "POST", body });
}

export async function analyzeResume(resume, jobDescription) {
  const body = new FormData();
  body.append("resume", resume);
  body.append("job_description", jobDescription);
  return request("/resumes/analyze", { method: "POST", body });
}

export const getResumes = () => request("/resumes");
export const saveResumeDraft = (careerRole, details) =>
  request("/resumes", jsonRequest("POST", { career_role: careerRole, details }));
export const getResume = (id) => request(`/resumes/${encodeURIComponent(id)}`);
export const getResumeDownloadUrl = (id) =>
  `${API_BASE_URL}/resumes/${encodeURIComponent(id)}/download`;
export const getAnalysisHistory = () => request("/history");
export const getAnalysisReport = (id) => request(`/history/${encodeURIComponent(id)}`);
export const matchJobRole = (role) => request("/roles/match", jsonRequest("POST", { role }));
export const getAnalytics = () => request("/analytics");
export const getSettings = () => request("/settings");
export const updateSettings = (settings) => request("/settings", jsonRequest("PATCH", { settings }));
export const getProfilePhotoUrl = (cacheKey) =>
  `${API_BASE_URL}/profile/photo${cacheKey ? `?v=${encodeURIComponent(cacheKey)}` : ""}`;

export { API_BASE_URL };
