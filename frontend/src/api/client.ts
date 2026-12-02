/** The only place that calls `fetch`. Turns the API's 422 shape into field errors. */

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

export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Check the app is running.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const fieldErrors: Record<string, string> = {};
    if (Array.isArray(data?.detail)) {
      for (const item of data.detail) {
        if (item?.field && !(item.field in fieldErrors)) fieldErrors[item.field] = item.message;
      }
    }
    const message =
      response.status === 404
        ? "That record no longer exists."
        : (Object.values(fieldErrors)[0] ?? "Something went wrong. Try again.");
    throw new ApiError(response.status, message, fieldErrors);
  }
  return data as T;
}

export const get = <T>(path: string) => api<T>("GET", path);
export const post = <T>(path: string, body?: unknown) => api<T>("POST", path, body ?? {});
export const patch = <T>(path: string, body: unknown) => api<T>("PATCH", path, body);
export const del = (path: string) => api<void>("DELETE", path);
