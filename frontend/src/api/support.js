import { request } from "./client";

export const createSupportTicket = (body) =>
    request("/support/tickets", { method: "POST", body });

export const getMySupportTickets = () =>
    request("/support/tickets");
