// import { request } from "./client";
// import { USE_MOCK, delay, mockDatasets, mockProfile, mockUser } from "./mock";

// export const listDatasets = () =>
//   USE_MOCK ? delay({ datasets: mockDatasets, usage: mockUser.usage }) : request("/datasets");

// export const uploadDataset = (file) => {
//   if (USE_MOCK) return delay({ ...mockDatasets[0], id: "d3", name: file.name, sheets: [], usage: mockUser.usage });
//   const form = new FormData();
//   form.append("file", file);
//   return request("/datasets/upload", { method: "POST", form });
// };

// export const getProfile = (id) => (USE_MOCK ? delay(mockProfile) : request(`/datasets/${id}/profile`));
// export const deleteDataset = (id) => (USE_MOCK ? delay({ deleted: true }) : request(`/datasets/${id}`, { method: "DELETE" }));


// import { request } from "./client";

// // Initialize backend session
// export const initializeSession = () => {
//   return request("/session");
// };

// // Upload CSV or Excel file
// export const uploadDataset = (file) => {
//   const form = new FormData();
//   form.append("file", file);

//   return request("/datasets/upload", {
//     method: "POST",
//     form,
//   });
// };

// // Select Excel sheet
// export const selectExcelSheet = (id, sheetName) => {
//   return request(
//     `/datasets/${id}/select-sheet?sheet_name=${encodeURIComponent(sheetName)}`,
//     {
//       method: "POST",
//     }
//   );
// };

// // Get dataset profile
// export const getProfile = (id) => {
//   return request(`/datasets/${id}/profile`);
// };



//Yah wo wala hai jo mere kaam ka saath attach hai yah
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
