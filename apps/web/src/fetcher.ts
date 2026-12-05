// The fetch that the generated client (src/generated/api.ts) calls.
// It throws on a non-2xx status, so React Query sees a failed request as an error.
export class ApiError extends Error {
  readonly status: number;
  // The parsed JSON of the error response, when it had one. Screens read `error` and `gate` from it.
  readonly body: unknown;

  constructor(status: number, body?: unknown) {
    super(`API request failed: ${status}`);
    this.status = status;
    this.body = body;
  }
}

export const fetcher = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(url, init);
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => undefined));
  const body: unknown = res.status === 204 ? undefined : await res.json();
  return { data: body, status: res.status, headers: res.headers } as T;
};
