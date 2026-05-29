/**
 * API Client for AegisOps Backend — Refactored for Multi-Service Architecture.
 * 
 * Handles communication with:
 * 1. Agent Orchestration Service (Port 8000) — Chat, SSE, VM, Graph
 * 2. User Management Service (Port 8004) — Auth, Profile
 */

import axios, { AxiosInstance, AxiosError } from 'axios';

// Types
export interface Session {
  id: string;
  title: string;
  status: 'active' | 'closed';
  created_at: string;
  updated_at: string;
  closed_at?: string;
}

export interface Message {
  id: string;
  session_id: string;
  run_id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  confidentiality_score?: number;
  confidentiality_label?: 'low' | 'medium' | 'high';
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface Run {
  id: string;
  session_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  request_type?: string;
  routed_to?: string;
  started_at?: string;
  completed_at?: string;
  duration_seconds?: number;
}

export interface Feedback {
  message_id: string;
  feedback_type: 'up' | 'down';
  comment?: string;
  sensitivity_flag?: boolean;
}

export interface VMCommand {
  command: string;
  working_directory?: string;
  timeout?: number;
}

export interface ApprovalResponse {
  approval_id: string;
  approved: boolean;
  comment?: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  roles: string[];
  groups: string[];
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

class APIClient {
  private agentClient: AxiosInstance;
  private userClient: AxiosInstance;
  private agentBaseURL: string;
  private userBaseURL: string;

  constructor() {
    this.agentBaseURL = process.env.NEXT_PUBLIC_AGENT_SERVICE_URL || 'http://localhost:8000';
    this.userBaseURL = process.env.NEXT_PUBLIC_USER_SERVICE_URL || 'http://localhost:8004';

    const createInstance = (baseURL: string) => {
      const instance = axios.create({
        baseURL: baseURL,
        headers: {
          'Content-Type': 'application/json',
        },
      });

      // Request interceptor for auth
      instance.interceptors.request.use(
        (config) => {
          const token = this.getAccessToken();
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
          return config;
        },
        (error) => Promise.reject(error)
      );

      // Response interceptor for token refresh
      instance.interceptors.response.use(
        (response) => response,
        async (error: AxiosError) => {
          const originalRequest = error.config;
          
          if (error.response?.status === 401 && originalRequest) {
            try {
              await this.refreshToken();
              const token = this.getAccessToken();
              if (token && originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              return instance(originalRequest);
            } catch (refreshError) {
              this.clearTokens();
              if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
                window.location.href = '/login';
              }
              return Promise.reject(refreshError);
            }
          }
          
          return Promise.reject(error);
        }
      );

      return instance;
    };

    this.agentClient = createInstance(this.agentBaseURL);
    this.userClient = createInstance(this.userBaseURL);
  }

  // Token management
  private getAccessToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
    }
    return null;
  }

  private setTokens(tokens: AuthTokens): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', tokens.access_token);
      localStorage.setItem('refresh_token', tokens.refresh_token);
      localStorage.setItem('token_expires', String(Date.now() + tokens.expires_in * 1000));
    }
  }

  private clearTokens(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('id_token');
      localStorage.removeItem('token_expires');
      localStorage.removeItem('user');
      localStorage.removeItem('auth_type');
    }
  }

  // ===================================
  // Authentication (User Service)
  // ===================================

  async login(username: string, password: string): Promise<AuthTokens> {
    const response = await this.userClient.post<AuthTokens>('/auth/login', {
      username,
      password,
    });
    this.setTokens(response.data);
    return response.data;
  }

  async logout(): Promise<void> {
    try {
      await this.userClient.post('/auth/logout');
    } finally {
      this.clearTokens();
    }
  }

  async refreshToken(): Promise<AuthTokens> {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }
    
    const response = await this.userClient.post<AuthTokens>('/auth/refresh', {
      refresh_token: refreshToken,
    });
    this.setTokens(response.data);
    return response.data;
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.userClient.get<User>('/auth/me');
    return response.data;
  }

  // ===================================
  // Sessions (Agent Service)
  // ===================================

  async getSessions(): Promise<Session[]> {
    const response = await this.agentClient.get<Session[]>('/api/v1/sessions');
    return response.data;
  }

  async getSession(sessionId: string): Promise<Session> {
    const response = await this.agentClient.get<Session>(`/api/v1/sessions/${sessionId}`);
    return response.data;
  }

  async createSession(title?: string): Promise<Session> {
    const response = await this.agentClient.post<Session>('/api/v1/sessions', { title });
    return response.data;
  }

  async closeSession(sessionId: string): Promise<Session> {
    const response = await this.agentClient.post<Session>(`/api/v1/sessions/${sessionId}/close`);
    return response.data;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.agentClient.delete(`/api/v1/sessions/${sessionId}`);
  }

  // ===================================
  // Messages (Agent Service)
  // ===================================

  async getMessages(sessionId: string): Promise<Message[]> {
    const response = await this.agentClient.get<Message[]>(`/api/v1/sessions/${sessionId}/messages`);
    return response.data;
  }

  async sendMessage(sessionId: string, content: string): Promise<{ run_id: string; message: Message }> {
    const response = await this.agentClient.post<{ run_id: string; message: Message }>(
      `/api/v1/sessions/${sessionId}/messages`,
      { content }
    );
    return response.data;
  }

  // ===================================
  // Form Responses (Agent Service)
  // ===================================

  async submitFormResponse(
    sessionId: string,
    formId: string,
    runId: string,
    values: Record<string, any>
  ): Promise<void> {
    await this.agentClient.post(`/api/v1/sessions/${sessionId}/form-response`, {
      form_id: formId,
      run_id: runId,
      values
    });
  }

  // ===================================
  // Runs (Agent Service)
  // ===================================

  async getRun(runId: string): Promise<Run> {
    const response = await this.agentClient.get<Run>(`/api/v1/runs/${runId}`);
    return response.data;
  }

  async cancelRun(runId: string): Promise<void> {
    await this.agentClient.post(`/api/v1/runs/${runId}/cancel`);
  }

  // ===================================
  // Feedback (Agent Service)
  // ===================================

  async submitFeedback(feedback: Feedback): Promise<void> {
    await this.agentClient.post('/api/v1/sessions/feedback', feedback);
  }

  // ===================================
  // VM Console (Agent Service)
  // ===================================

  async executeVMCommand(command: VMCommand): Promise<{ execution_id: string }> {
    const response = await this.agentClient.post<{ execution_id: string }>('/api/v1/vm/execute', command);
    return response.data;
  }

  async sendVMInput(executionId: string, input: string): Promise<void> {
    await this.agentClient.post(`/api/v1/vm/${executionId}/input`, { input });
  }

  // ===================================
  // Approvals (Agent Service)
  // ===================================

  async respondToApproval(response: ApprovalResponse): Promise<void> {
    await this.agentClient.post(`/api/v1/approvals/${response.approval_id}/respond`, {
      approval_id: response.approval_id,
      approved: response.approved,
      response: response.comment, // Map comment to response field
      comment: response.comment,
    });
  }

  // ===================================
  // Health (Agent Service)
  // ===================================

  async healthCheck(): Promise<{ status: string; services: Record<string, string> }> {
    const response = await this.agentClient.get<{ status: string; services: Record<string, string> }>('/health');
    return response.data;
  }

  // ===================================
  // SSE URL Builder (Agent Service)
  // ===================================

  getSSEUrl(runId: string): string {
    const token = this.getAccessToken();
    return `${this.agentBaseURL}/api/v1/sse/runs/${runId}${token ? `?token=${token}` : ''}`;
  }

  getVMSSEUrl(executionId: string): string {
    const token = this.getAccessToken();
    return `${this.agentBaseURL}/api/v1/sse/vm/${executionId}${token ? `?token=${token}` : ''}`;
  }
}

// Export singleton instance
export const apiClient = new APIClient();
export default apiClient;
