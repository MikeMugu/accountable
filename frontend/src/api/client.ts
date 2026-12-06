/**
 * The only place that calls `fetch` for the API. Sends the sign-in token, turns a 401 into
 * the end of the session (R-AUTH-5) and the API's 422 shape into field errors.
 */
import { endSession, getToken } from "../features/auth/session";

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export const SESSION_ENDED = "Your session has ended. Sign in again.";

async function headers(body: unknown, signedIn: boolean): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (body !== undefined) result["Content-Type"] = "application/json";
  const token = signedIn ? await getToken() : null;
  if (token) result.Authorization = `Bearer ${token}`;
  return result;
}

export async function api<T>(
  method: Method,
  path: string,
  body?: unknown,
  signedIn = true,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await headers(body, signedIn),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Check the app is running.");
  }
  if (response.status === 401 && signedIn) {
    void endSession();
    throw new ApiError(401, SESSION_ENDED);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw failure(response.status, data);
  return data as T;
}

/** The API's error reply as an ApiError, with a 422's messages by field. */
function failure(status: number, data: { detail?: unknown } | null): ApiError {
  const fieldErrors: Record<string, string> = {};
  if (Array.isArray(data?.detail)) {
    for (const item of data.detail) {
      if (item?.field && !(item.field in fieldErrors)) fieldErrors[item.field] = item.message;
    }
  }
  const message =
    status === 404
      ? "That record no longer exists."
      : (Object.values(fieldErrors)[0] ?? "Something went wrong. Try again.");
  return new ApiError(status, message, fieldErrors);
}

export const get = <T>(path: string) => api<T>("GET", path);
/** For the few routes that answer without a sign-in, such as the sign-in settings. */
export const getPublic = <T>(path: string) => api<T>("GET", path, undefined, false);
export const post = <T>(path: string, body?: unknown) => api<T>("POST", path, body ?? {});
export const patch = <T>(path: string, body: unknown) => api<T>("PATCH", path, body);
export const del = (path: string) => api<void>("DELETE", path);
