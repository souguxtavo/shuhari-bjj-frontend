const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE_URL = (rawApiUrl && rawApiUrl.length > 0
  ? rawApiUrl
  : 'http://localhost:8080/api'
).replace(/\/+$/, '');

export const API_TIMEOUT_MS = 15_000;
