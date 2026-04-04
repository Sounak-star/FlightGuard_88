const trimTrailingSlashes = (value) => value.replace(/\/+$/, '');

const parseApiKeys = (value) =>
    (value || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();

export const API_BASE_URL = rawApiBaseUrl
    ? trimTrailingSlashes(rawApiBaseUrl)
    : 'http://localhost:8000';

export const PREDICT_ENDPOINT = `${API_BASE_URL}/predict`;
export const OPENWEATHER_API_KEYS = parseApiKeys(import.meta.env.VITE_OPENWEATHER_API_KEYS);
export const AIRLABS_API_KEYS = parseApiKeys(import.meta.env.VITE_AIRLABS_API_KEYS);
export const AVIATIONSTACK_API_KEY = (import.meta.env.VITE_AVIATIONSTACK_API_KEY || '').trim();
