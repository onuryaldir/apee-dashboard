const API_URL = process.env.NEXT_PUBLIC_API_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' ? 'https://api.apeesecurity.com' : 'http://localhost:8081');

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...headers,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new ApiError(res.status, error.error || 'Request failed');
  }

  return res.json();
}

// Auth
export const auth = {
  login: (email: string, password: string) =>
    fetchApi<{ token: string; user: User }>('/api/v1/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    fetchApi<{ status: string }>('/api/v1/admin/logout', {
      method: 'POST',
    }),

  register: (data: { org_name: string; email: string; password: string; name: string }) =>
    fetchApi<{ token: string; user: User }>('/api/v1/admin/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

// Devices
export const devices = {
  list: () => fetchApi<Device[]>('/api/v1/admin/devices'),
  get: (id: string) => fetchApi<Device>(`/api/v1/admin/devices/${id}`),
  revoke: (id: string) => fetchApi<void>(`/api/v1/admin/devices/${id}`, { method: 'DELETE' }),
  assignToGroup: (id: string, groupId: string | null) =>
    fetchApi<void>(`/api/v1/admin/devices/${id}/group`, {
      method: 'PUT',
      body: JSON.stringify({ group_id: groupId }),
    }),
};

// Device Groups
export const deviceGroups = {
  list: () => fetchApi<DeviceGroup[]>('/api/v1/admin/device-groups'),
  create: (data: { name: string; description?: string }) =>
    fetchApi<DeviceGroup>('/api/v1/admin/device-groups', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: { name: string; description?: string }) =>
    fetchApi<DeviceGroup>(`/api/v1/admin/device-groups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (id: string) => fetchApi<void>(`/api/v1/admin/device-groups/${id}`, { method: 'DELETE' }),
  getPolicies: (id: string) => fetchApi<Policy[]>(`/api/v1/admin/device-groups/${id}/policies`),
};

// Policies
export const policies = {
  list: () => fetchApi<Policy[]>('/api/v1/admin/policies'),
  create: (data: CreatePolicyInput) =>
    fetchApi<Policy>('/api/v1/admin/policies', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<CreatePolicyInput>) =>
    fetchApi<Policy>(`/api/v1/admin/policies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (id: string) => fetchApi<void>(`/api/v1/admin/policies/${id}`, { method: 'DELETE' }),
  getAssignments: (id: string) =>
    fetchApi<{ policy: Policy; group_ids: string[] }>(`/api/v1/admin/policies/${id}/assignments`),
  setAssignments: (id: string, groupIds: string[]) =>
    fetchApi<void>(`/api/v1/admin/policies/${id}/assignments`, {
      method: 'PUT',
      body: JSON.stringify({ group_ids: groupIds }),
    }),
};

// Enrollment Tokens
export const enrollmentTokens = {
  list: () => fetchApi<EnrollmentToken[]>('/api/v1/admin/enrollment-tokens'),
  create: (data: { name: string; max_uses?: number; expires_at?: string }) =>
    fetchApi<EnrollmentToken>('/api/v1/admin/enrollment-tokens', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    fetchApi<void>(`/api/v1/admin/enrollment-tokens/${id}`, { method: 'DELETE' }),
};

// Logs
export const logs = {
  list: async (params?: { device_id?: string; decision?: string; limit?: number; offset?: number }) => {
    const query = new URLSearchParams();
    if (params?.device_id) query.set('device_id', params.device_id);
    if (params?.decision) query.set('decision', params.decision);
    if (params?.limit) query.set('limit', params.limit.toString());
    if (params?.offset) query.set('offset', params.offset.toString());
    const response = await fetchApi<{ logs: Log[]; total: number }>(`/api/v1/admin/logs?${query}`);
    return response.logs || [];
  },
  stats: () => fetchApi<LogStats>('/api/v1/admin/logs/stats'),
};

// Organization
export const organization = {
  get: () => fetchApi<Organization>('/api/v1/admin/org'),
};

// Types
export interface User {
  id: string;
  org_id: string;
  email: string;
  name: string;
  role: string;
  created_at: string;
}

export interface Device {
  id: string;
  org_id: string;
  group_id: string | null;
  machine_id: string;
  hostname: string;
  os: string;
  os_version: string;
  username: string;
  ip_address: string | null;
  agent_version: string;
  status: 'active' | 'inactive' | 'revoked';
  enrolled_at: string;
  last_seen: string;
  // Extended fields from API
  block_count?: number;
  allow_count?: number;
}

export interface DeviceGroup {
  id: string;
  org_id: string;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
  // Extended fields from API
  device_count?: number;
  policy_count?: number;
}

export interface Policy {
  id: string;
  org_id: string;
  name: string;
  description?: string;
  rules: PolicyRule[];
  priority: number;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface PolicyRule {
  id: string;
  scope: '*' | 'llm' | 'tool';
  tool?: string;
  type: string;
  parameters?: Record<string, unknown>;
  action: 'BLOCK' | 'ALLOW' | 'MUTATE';
  mutation?: {
    type: 'prefix' | 'suffix' | 'replace';
    content: string;
  };
}

export interface CreatePolicyInput {
  name: string;
  description?: string;
  rules: PolicyRule[];
  priority?: number;
  enabled?: boolean;
}

export interface EnrollmentToken {
  id: string;
  org_id: string;
  token: string;
  name: string;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  created_by: string;
  created_at: string;
}

export interface Log {
  id: string;
  device_id: string;
  timestamp: string;
  tool: string;
  command: string;
  args: string;
  working_dir: string;
  decision: 'ALLOW' | 'BLOCK';
  rule_id: string;
  reason: string;
}

export interface LogStats {
  total: number;
  allowed: number;
  blocked: number;
  by_tool: Record<string, number>;
}

export interface Organization {
  id: string;
  name: string;
  plan: string;
  created_at: string;
}

export { ApiError };
