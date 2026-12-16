import { request } from "./client";

export const getAdminDashboard = () =>
    request("/admin/dashboard");

export const getAdminUsers = (page = 1, limit = 20) =>
    request(`/admin/users?page=${page}&limit=${limit}`);

export const getAdminDatasets = (page = 1, limit = 20) =>
    request(`/admin/datasets?page=${page}&limit=${limit}`);

export const getAdminUsage = () =>
    request("/admin/usage");

export const getAdminHealth = () =>
    request("/admin/health");

export const getAdminAuditLogs = (page = 1, limit = 25) =>
    request(`/admin/audit-logs?page=${page}&limit=${limit}`);


export const getAdminSupportTickets = (page = 1, limit = 100, status = "", search = "") => {
    const params = new URLSearchParams({ page, limit });
    if (status) params.set("status", status);
    if (search.trim()) params.set("search", search.trim());
    return request(`/admin/support/tickets?${params.toString()}`);
};

export const updateAdminSupportTicket = (ticketId, body) =>
    request(`/admin/support/tickets/${ticketId}`, {
        method: "PATCH",
        body,
    });
