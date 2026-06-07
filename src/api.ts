const BASE = '/api/v1'

export async function login(email: string, password: string): Promise<{ token: string; userId: string }> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`Login failed: ${res.status}`)
  return res.json()
}

export async function chat(
  token: string,
  sessionId: string | null,
  message: string,
): Promise<{ sessionId: string; message: string }> {
  const res = await fetch(`${BASE}/agent/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sessionId, message }),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Chat failed: ${res.status}${text ? ' — ' + text : ''}`)
  }
  return res.json()
}

export interface Request {
  id: string
  title: string
  status: string
  currentStepOrder: number
  createdAt: string
  updatedAt: string
}

export interface AuditEntry {
  id: string
  action: string
  details: Record<string, unknown> | null
  createdAt: string
}

async function authGet<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`${res.status}`)
  return res.json()
}

export interface AgentLog {
  id: string
  sessionId: string
  userMessage: string
  toolCalls: unknown[] | null
  assistantResponse: string
  durationMs: number
  createdAt: string
}

export async function getAgentLogs(token: string): Promise<AgentLog[]> {
  const data = await authGet<{ content: AgentLog[] }>(token, '/agent/logs?page=0&size=100')
  return data.content
}

export async function getRequests(token: string): Promise<Request[]> {
  const data = await authGet<{ content: Request[] }>(token, '/requests?page=0&size=50')
  return data.content
}

export async function getAuditTrail(token: string, requestId: string): Promise<AuditEntry[]> {
  const data = await authGet<{ content: AuditEntry[] }>(token, `/requests/${requestId}/audit?page=0&size=100`)
  return data.content
}
