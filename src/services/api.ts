import type { BeltCategory, BeltDefinition, HealthResponse, ProblemDetail } from '../types/api';

const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE_URL = (rawApiUrl && rawApiUrl.length > 0
  ? rawApiUrl
  : 'http://localhost:8080/api'
).replace(/\/+$/, '');

export const API_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  readonly status: number;
  readonly problem?: ProblemDetail;

  constructor(status: number, message: string, problem?: ProblemDetail) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string | null;
  academyId?: string | number | null;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export function buildApiUrl(path: string, baseUrl: string = API_BASE_URL): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

function sendFormDataWithXhr<T>(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: FormData,
  timeoutMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = timeoutMs;

    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === 'content-type') {
        continue;
      }
      xhr.setRequestHeader(key, value);
    }

    xhr.onload = () => {
      const status = xhr.status;
      const rawText = typeof xhr.responseText === 'string' ? xhr.responseText : '';

      if (status < 200 || status >= 300) {
        let problem: ProblemDetail | undefined;
        try {
          problem = rawText ? (JSON.parse(rawText) as ProblemDetail) : undefined;
        } catch {
          problem = undefined;
        }
        const message =
          problem?.detail ??
          problem?.title ??
          `Erro na comunicação com o servidor (${status}).`;
        reject(new ApiError(status, message, problem));
        return;
      }

      if (status === 204 || !rawText) {
        resolve(undefined as T);
        return;
      }

      try {
        resolve(JSON.parse(rawText) as T);
      } catch {
        reject(new ApiError(status, 'Resposta inválida recebida do servidor.'));
      }
    };

    xhr.ontimeout = () => {
      reject(new ApiError(408, 'Tempo limite excedido ao enviar o arquivo para o servidor.'));
    };

    xhr.onerror = () => {
      reject(new ApiError(0, 'Não foi possível conectar ao servidor. Verifique sua rede.'));
    };

    xhr.onabort = () => {
      reject(new ApiError(408, 'Envio cancelado por tempo limite.'));
    };

    xhr.send(body);
  });
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  fetchImpl: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? API_TIMEOUT_MS;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }
  if (options.academyId !== undefined && options.academyId !== null) {
    headers['X-Academy-Id'] = String(options.academyId);
  }

  const url = buildApiUrl(path, baseUrl);
  const method = options.method ?? 'GET';

  // Expo SDK 58 replaces global fetch with expo/fetch, which rejects RN's { uri, name, type }
  // FormData parts. Native XMLHttpRequest streams multipart files directly from disk via OkHttp/NSURLSession.
  if (isFormData && fetchImpl === fetch && typeof XMLHttpRequest !== 'undefined') {
    return sendFormDataWithXhr<T>(url, method, headers, options.body as FormData, timeoutMs);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method,
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      signal: controller.signal,
    });

    if (!response.ok) {
      let problem: ProblemDetail | undefined;
      try {
        problem = (await response.json()) as ProblemDetail;
      } catch {
        problem = undefined;
      }
      const message =
        problem?.detail ??
        problem?.title ??
        `Erro na comunicação com o servidor (${response.status}).`;
      throw new ApiError(response.status, message, problem);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError(408, 'Tempo limite excedido ao conectar com o servidor.');
    }
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Verifique sua rede.');
  } finally {
    clearTimeout(timeout);
  }
}

export const healthService = {
  check: () => apiRequest<HealthResponse>('/health'),
};

export const beltService = {
  list: (category?: BeltCategory) =>
    apiRequest<BeltDefinition[]>(category ? `/belts?category=${category}` : '/belts'),
};
