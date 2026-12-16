
//Yah saath attach karo
import { request } from "./client";

// Initialize backend session
export const initializeSession = () => {
  return request("/session");
};

// Upload CSV or Excel file
export const uploadDataset = (file) => {
  const form = new FormData();
  form.append("file", file);

  return request("/datasets/upload", {
    method: "POST",
    form,
  });
};

// Select Excel sheet
export const selectExcelSheet = (id, sheetName) => {
  return request(
    `/datasets/${id}/select-sheet?sheet_name=${encodeURIComponent(sheetName)}`,
    {
      method: "POST",
    }
  );
};

// Get dataset profile
export const getProfile = (id) => {
  return request(`/datasets/${id}/profile`);
};

// Get cleaning suggestions for a dataset
export const getCleaningSuggestions = (id) => {
  return request(`/datasets/${id}/cleaning/suggestions`);
};

// Execute automatic cleaning
export const runAutoClean = (id) => {
  return request(`/datasets/${id}/cleaning/auto`, {
    method: "POST",
  });
};

// Execute user-approved review actions
export const runReviewActions = (id, approvedActionIds) => {
  return request(`/datasets/${id}/cleaning/review`, {
    method: "POST",
    body: {
      approved_action_ids: approvedActionIds,
    },
  });
};

export const listDatasets = () => request("/datasets");
// Get current user's daily upload usage
export const getUploadUsage = () => request("/datasets/usage");
