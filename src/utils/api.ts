import { ApiResponse, Invoice, Client, AuthResponse } from '../types/index.js';

// Use relative URLs - Vite will proxy them to the backend
// const API_URL = ''; // Unused - keeping for future reference

interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  credentials?: RequestCredentials;
}

interface GetProcessedEmailsResponse {
  emails: Invoice[];
  count: number;
}

class ApiClient {
  private token: string | null;

  constructor() {
    // Check for token on every request, not just on initialization
    this.token = null;
    this.loadToken();
  }

  private loadToken(): void {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('authToken');
    }
  }

  setToken(token: string | null): void {
    this.token = token;
    if (token) {
      localStorage.setItem('authToken', token);
    } else {
      localStorage.removeItem('authToken');
    }
  }

  async request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    // Always reload token before making request
    this.loadToken();
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(`${endpoint}`, {
      ...options,
      headers,
      credentials: 'include'
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Request failed');
    }

    return data;
  }

  // Auth methods
  async login(email: string, password?: string): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    
    // Handle our JWT token
    if (data.token) {
      this.setToken(data.token);
    }
    
    return data;
  }

  async register(email: string, password: string, name: string, companyName: string): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, companyName })
    });
    
    if (data.token) {
      this.setToken(data.token);
    }
    
    return data;
  }

  async logout(): Promise<void> {
    await this.request('/api/auth/logout', { method: 'POST' });
    this.setToken(null);
  }

  async getSession(): Promise<any> {
    return this.request('/api/auth/session');
  }

  async getCurrentUser(): Promise<any> {
    return this.request('/api/auth/me');
  }

  // Client methods
  async getClientData(): Promise<ApiResponse<Client>> {
    return this.request('/api/clients/me');
  }

  async updateClient(data: Partial<Client>): Promise<ApiResponse<Client>> {
    return this.request('/api/clients/me', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async getProcessedEmails(page: number = 1, limit: number = 10): Promise<GetProcessedEmailsResponse> {
    // Use the invoices endpoint which returns the correct data structure
    const response = await this.request<{ invoices: Invoice[]; count: number }>(`/api/invoices?page=${page}&limit=${limit}`);
    // Transform the response to match what Dashboard expects
    return {
      emails: response.invoices || [],
      count: response.count || 0
    };
  }

  async reprocessEmail(emailId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/clients/emails/${emailId}/reprocess`, {
      method: 'POST'
    });
  }

  async updateAISettings(settings: any): Promise<ApiResponse<any>> {
    return this.request('/api/clients/ai-settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
  }

  async updateSheetSettings(settings: any): Promise<ApiResponse<any>> {
    return this.request('/api/clients/sheet-settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
  }

  // Invoice methods
  async getInvoices(page?: number, limit?: number): Promise<{ invoices: Invoice[]; count: number }> {
    const params = new URLSearchParams();
    if (page) params.append('page', page.toString());
    if (limit) params.append('limit', limit.toString());
    
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/api/invoices${query}`);
  }

  async getInvoiceStats(): Promise<any> {
    return this.request('/api/invoices/stats');
  }

  async getInvoice(id: string): Promise<{ invoice: Invoice }> {
    return this.request(`/api/invoices/${id}`);
  }
}

export const api = new ApiClient();