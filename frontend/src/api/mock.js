// Fake data shaped exactly like the real API, so you can build pages before the backend is ready.
import { ApiError } from "./client";

export const USE_MOCK = true; // set to false when the real backend is ready

export const delay = (value, ms = 400) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

export const mockUser = {
  id: 1, name: "Ayesha Khan", email: "ayesha@example.com", plan: "free",
  limits: { uploads_per_day: 3, max_datasets: 5, max_file_mb: 10, retention_days: 7 },
  usage: { uploads_used_today: 1, uploads_limit: 3, resets_at: "2026-12-07T00:00:00+05:00" },
};

export const mockDatasets = [
  { id: "d1", name: "titanic.csv", n_rows: 891, n_cols: 12, size_bytes: 61194, status: "cleaned", created_at: "2026-12-06T10:00:00", last_opened_at: "2026-12-06T10:05:00" },
  { id: "d2", name: "house_prices.csv", n_rows: 1460, n_cols: 81, size_bytes: 460676, status: "uploaded", created_at: "2026-12-05T09:00:00", last_opened_at: "2026-12-05T09:00:00" },
];

export const mockProfile = {
  dataset: mockDatasets[0], n_rows: 891, n_cols: 12, memory_mb: 0.4, duplicate_rows: 0, missing_cells: 866, missing_pct: 8.1,
  columns: [
    { name: "PassengerId", type: "number", missing: 0, missing_pct: 0, unique: 891, sample: ["1", "2", "3"] },
    { name: "Sex", type: "category", missing: 0, missing_pct: 0, unique: 2, sample: ["male", "female"] },
    { name: "Age", type: "number", missing: 177, missing_pct: 19.9, unique: 88, sample: ["22", "38", "26"] },
    { name: "Cabin", type: "text", missing: 687, missing_pct: 77.1, unique: 147, sample: ["C85", "E46"] },
  ],
};

export const isMockLoggedIn = () => sessionStorage.getItem("mockLoggedIn") === "1";
export const setMockLoggedIn = (v) => (v ? sessionStorage.setItem("mockLoggedIn", "1") : sessionStorage.removeItem("mockLoggedIn"));
export const notLoggedIn = () => new ApiError(401, "NOT_LOGGED_IN", "Please log in to continue.");