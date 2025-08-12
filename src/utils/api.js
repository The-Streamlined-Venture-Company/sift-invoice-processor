// Use relative URLs - Vite will proxy them to the backend
const API_URL = '';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('authToken');
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('authToken', token);
    } else {
      localStorage.removeItem('authToken');
    }
  }

  async request(endpoint, options = {}) {
    const headers = {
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
  async login(email, password) {
    const data = await this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    
    // Handle our JWT token
    if (data.token) {
      this.setToken(data.token);
    }
    // Also handle Supabase token if present
    else if (data.session?.access_token) {
      this.setToken(data.session.access_token);
    }
    
    return data;
  }

  async register(email, password, name, companyName) {
    const data = await this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, companyName })
    });
    
    if (data.session?.access_token) {
      this.setToken(data.session.access_token);
    }
    
    return data;
  }

  async logout() {
    await this.request('/api/auth/logout', { method: 'POST' });
    this.setToken(null);
  }

  async getSession() {
    return this.request('/api/auth/session');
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
}

export const api = new ApiClient();