
export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function getErrorMessage(data, status) {
  // Custom API error format
  if (data?.error?.message) {
    return data.error.message;
  }

  // FastAPI HTTPException format
  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (typeof data?.detail?.message === "string") {
    return data.detail.message;
  }

  // Pydantic validation errors
  if (Array.isArray(data?.detail)) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== "body").join(" → ")
          : "Input";

        return `${field}: ${item.msg || "Invalid value"}`;
      })
      .join(". ");
  }

  // Other API error formats
  if (typeof data?.message === "string") {
    return data.message;
  }

  const messages = {
    400: "Invalid request. Please check your information.",
    401: "Invalid email or password.",
    403: "You do not have permission to perform this action.",
    404: "The requested resource was not found.",
    413: "The uploaded file is too large.",
    422: "Some information is invalid. Please check your input.",
    429: "Too many requests. Please try again later.",
    500: "A server error occurred. Please try again.",
    502: "The server is temporarily unavailable.",
    503: "The service is temporarily unavailable.",
  };

  return messages[status] || "Something went wrong. Please try again.";
}

// One function for every call to the backend.
export async function request(path, { method = "GET", body, form } = {}) {
  const options = {
    method,
    credentials: "include",
    headers: {},
  };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  if (form) {
    options.body = form;
  }

  let res;

  try {
    res = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Cannot reach the server. Check your connection and try again."
    );
  }

  let data = null;

  try {
    const responseText = await res.text();
    data = responseText ? JSON.parse(responseText) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const code =
      data?.error?.code ||
      data?.code ||
      data?.detail?.code ||
      (res.status === 401 ? "UNAUTHORIZED" : "HTTP_ERROR");

    const message = getErrorMessage(data, res.status);

    throw new ApiError(res.status, code, message, data || {});
  }

  return data;
}
