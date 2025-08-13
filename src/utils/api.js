// Use relative URLs - Vite will proxy them to the backend
const API_URL = '';

class ApiClient {
  constructor() {
    // Don't store token as instance variable, always get fresh from localStorage
  }

  getToken() {
    return localStorage.getItem('authToken');
  }

  setToken(token) {
    if (token) {
      localStorage.setItem('authToken', token);
    } else {
      localStorage.removeItem('authToken');
    }
  }

  async request(endpoint, options = {}) {
    const token = this.getToken(); // Always get fresh token
    
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
        credentials: 'include'
      });

      const data = await response.json();

      if (!response.ok) {
        console.error(`[API] Request failed with status ${response.status}:`, data);
        if (response.status === 401) {
          // Clear token and redirect to login on 401
          this.setToken(null);
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
        throw new Error(data.error || 'Request failed');
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Auth methods
  async login(email, password) {
    const data = await this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    
    // Handle our JWT token
    if (data.token) {
      this.setToken(data.token);
    }
    
    return data;
  }

  async register(email, password, name, companyName) {
    const data = await this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, companyName })
    });
    
    if (data.token) {
      this.setToken(data.token);
    }
    
    return data;
  }

  async logout() {
    // Don't call backend logout, just clear local token
    this.setToken(null);
    localStorage.clear();
    sessionStorage.clear();
  }

  async getSession() {
    return this.request('/api/auth/session');
  }

  async getCurrentUser() {
    return this.request('/api/auth/me');
  }

  // Client methods
  async getClientData() {
    return this.request('/api/clients/me');
  }

  async updateClient(data) {
    return this.request('/api/clients/me', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async getProcessedEmails(page = 1, limit = 10) {
    // Use the invoices endpoint which returns the correct data structure
    const response = await this.request(`/api/invoices?page=${page}&limit=${limit}`);
    // Transform the response to match what Dashboard expects
    return {
      emails: response.invoices || [],
      count: response.count || 0
    };
  }

  async reprocessEmail(emailId) {
    return this.request(`/api/clients/emails/${emailId}/reprocess`, {
      method: 'POST'
    });
  }

  async updateAISettings(settings) {
    return this.request('/api/clients/ai-settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
  }

  async updateSheetSettings(settings) {
    return this.request('/api/clients/sheet-settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
  }

  // Invoice methods
  async getInvoices(page, limit) {
    const params = new URLSearchParams();
    if (page) params.append('page', page.toString());
    if (limit) params.append('limit', limit.toString());
    
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/api/invoices${query}`);
  }

  async getInvoiceStats() {
    return this.request('/api/invoices/stats');
  }

  async getInvoice(id) {
    return this.request(`/api/invoices/${id}`);
  }
}

export const api = new ApiClient();