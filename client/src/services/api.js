import axios from 'axios';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalizedMessage =
      error.response?.data?.message ||
      error.message ||
      'Unable to communicate with the server.';

    const normalizedError = new Error(normalizedMessage);
    normalizedError.status = error.response?.status || null;
    normalizedError.raw = error;

    return Promise.reject(normalizedError);
  }
);

export const getApiBaseUrl = () => API_BASE_URL;
