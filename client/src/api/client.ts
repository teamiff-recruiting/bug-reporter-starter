import { Report } from "../types/Report";
import { CheckStatusResponse } from "../types/Auth";
import type { ApiErrorResponse } from "../types/Api";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:4000"
).replace(/\/$/, "");

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /** Resolves a server-relative path or absolute URL to a full URL. */
  resolveUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    return `${this.baseUrl}/${path.replace(/^\//, "")}`;
  }

  /** Returns a fully-qualified URL for an attachment, or empty string if absent. */
  resolveAttachmentUrl(attachmentUrl?: string): string {
    if (!attachmentUrl) return "";
    return this.resolveUrl(attachmentUrl);
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const contentTypeHeader: Record<string, string> =
      options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" };

    const response = await fetch(url, {
      ...options,
      headers: {
        ...contentTypeHeader,
        ...options.headers,
      },
    });

    if (!response.ok) {
      let message = `${response.status} ${response.statusText}`;
      try {
        const data: ApiErrorResponse = await response.json();
        if (data?.error) message = data.error;
      } catch {
      }
      throw new Error(message);
    }

    return response.json();
  }

  async getReports(): Promise<Report[]> {
    return this.request<Report[]>("/api/reports");
  }

  async createReport(formData: FormData): Promise<Report> {
    return this.request<Report>("/api/reports", {
      method: "POST",
      body: formData,
    });
  }

  async approveReport(id: string): Promise<Report> {
    return this.request<Report>(`/api/reports/${id}/approve`, {
      method: "POST",
    });
  }

  async resolveReport(id: string): Promise<Report> {
    return this.request<Report>(`/api/reports/${id}/resolve`, {
      method: "POST",
    });
  }

  async reopenReport(id: string): Promise<Report> {
    return this.request<Report>(`/api/reports/${id}/reopen`, {
      method: "POST",
    });
  }

  async createTestReports(
    count: number,
    options?: { contactEmail: string; contactName?: string },
  ): Promise<Report[]> {
    const body = options
      ? { count, contactEmail: options.contactEmail, contactName: options.contactName }
      : { count };
    return this.request<Report[]>("/api/reports/test-seed", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async checkStatus(email: string): Promise<CheckStatusResponse> {
    return this.request<CheckStatusResponse>("/api/check-status", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
