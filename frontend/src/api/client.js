export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// One function for every call to the backend.
export async function request(path, { method = "GET", body, form } = {}) {
  const options = { method, credentials: "include", headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  if (form) options.body = form; // FormData for file upload: the browser sets the headers

  let res;
  try {
    res = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Check your connection and try again.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or not JSON */
  }

  if (!res.ok) {
    const e = (data && data.error) || {};
    throw new ApiError(res.status, e.code || "UNKNOWN", e.message || "Something went wrong. Please try again.", e);
  }
  return data;
}