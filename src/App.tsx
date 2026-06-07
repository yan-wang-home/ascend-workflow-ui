import { useState, useRef, useEffect, useCallback } from 'react'
import { login, chat, getRequests, getAuditTrail, getAgentLogs } from './api'
import type { Request as WFRequest, AuditEntry, AgentLog } from './api'
import type { Role, UserProfile, Message, UserSession } from './types'

const USERS: UserProfile[] = [
  { role: 'Admin',     email: 'admin@ascend.com',     color: '#6366f1', initials: 'AD' },
  { role: 'Requester', email: 'requester@ascend.com', color: '#ec4899', initials: 'RQ' },
  { role: 'Manager',   email: 'manager@ascend.com',   color: '#0ea5e9', initials: 'MG' },
  { role: 'Finance',   email: 'finance@ascend.com',   color: '#10b981', initials: 'FN' },
  { role: 'VP',        email: 'vp@ascend.com',        color: '#f59e0b', initials: 'VP' },
]

const PASSWORD = 'password123'

function emptySession(): UserSession {
  return { token: null, sessionId: null, messages: [], loading: false, error: null }
}

function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function App() {
  const [activeRole, setActiveRole] = useState<Role>('Admin')
  const [sessions, setSessions] = useState<Record<Role, UserSession>>({
    Admin:     emptySession(),
    Manager:   emptySession(),
    Finance:   emptySession(),
    VP:        emptySession(),
    Requester: emptySession(),
  })
  const [input, setInput] = useState('')
  const [sentHistory, setSentHistory] = useState<Record<Role, string[]>>({
    Admin: [], Manager: [], Finance: [], VP: [], Requester: [],
  })
  const [historyIdx, setHistoryIdx] = useState(-1)
  const [historyDraft, setHistoryDraft] = useState('')
  const [auditOpen, setAuditOpen] = useState(false)
  const [requests, setRequests] = useState<WFRequest[]>([])
  const [requestsLoading, setRequestsLoading] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<WFRequest | null>(null)
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [logsOpen, setLogsOpen] = useState(false)
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [expandedLog, setExpandedLog] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const activeUser = USERS.find(u => u.role === activeRole)!
  const session = sessions[activeRole]

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [sessions, activeRole])

  useEffect(() => {
    inputRef.current?.focus()
  }, [activeRole])

  const updateSession = useCallback((role: Role, patch: Partial<UserSession>) => {
    setSessions(prev => ({ ...prev, [role]: { ...prev[role], ...patch } }))
  }, [])

  const openAuditPanel = useCallback(async () => {
    setAuditOpen(true)
    setSelectedRequest(null)
    setAuditEntries([])

    let token = sessions[activeRole].token
    if (!token) {
      const user = USERS.find(u => u.role === activeRole)!
      const auth = await login(user.email, PASSWORD)
      token = auth.token
      updateSession(activeRole, { token })
    }

    setRequestsLoading(true)
    try {
      const list = await getRequests(token)
      setRequests(list)
    } catch {
      setRequests([])
    } finally {
      setRequestsLoading(false)
    }
  }, [activeRole, sessions, updateSession])

  const selectRequest = useCallback(async (req: WFRequest) => {
    setSelectedRequest(req)
    setAuditEntries([])
    const token = sessions[activeRole].token
    if (!token) return
    setAuditLoading(true)
    try {
      const entries = await getAuditTrail(token, req.id)
      setAuditEntries(entries)
    } catch {
      setAuditEntries([])
    } finally {
      setAuditLoading(false)
    }
  }, [activeRole, sessions])

  const openLogsPanel = useCallback(async () => {
    setLogsOpen(true)
    setExpandedLog(null)
    let token = sessions[activeRole].token
    if (!token) {
      const user = USERS.find(u => u.role === activeRole)!
      const auth = await login(user.email, PASSWORD)
      token = auth.token
      updateSession(activeRole, { token })
    }
    setLogsLoading(true)
    try {
      const logs = await getAgentLogs(token)
      setAgentLogs(logs)
    } catch {
      setAgentLogs([])
    } finally {
      setLogsLoading(false)
    }
  }, [activeRole, sessions, updateSession])

  // Reset panels and history navigation when user switches
  useEffect(() => {
    setAuditOpen(false)
    setLogsOpen(false)
    setSelectedRequest(null)
    setRequests([])
    setAuditEntries([])
    setAgentLogs([])
    setExpandedLog(null)
    setHistoryIdx(-1)
    setHistoryDraft('')
    setInput('')
  }, [activeRole])

  const sendMessage = useCallback(async () => {
    const text = input.trim()
    if (!text || session.loading) return
    setInput('')
    setHistoryIdx(-1)
    setHistoryDraft('')
    setSentHistory(prev => ({ ...prev, [activeRole]: [text, ...prev[activeRole]] }))

    const role = activeRole
    const current = sessions[role]

    const userMsg: Message = { role: 'user', content: text, timestamp: new Date() }
    updateSession(role, {
      messages: [...current.messages, userMsg],
      loading: true,
      error: null,
    })

    try {
      let token = current.token
      let sessionId = current.sessionId

      if (!token) {
        const user = USERS.find(u => u.role === role)!
        const auth = await login(user.email, PASSWORD)
        token = auth.token
      }

      const res = await chat(token, sessionId, text)
      sessionId = res.sessionId

      const assistantMsg: Message = { role: 'assistant', content: res.message, timestamp: new Date() }
      setSessions(prev => ({
        ...prev,
        [role]: {
          ...prev[role],
          token,
          sessionId,
          messages: [...prev[role].messages, assistantMsg],
          loading: false,
          error: null,
        },
      }))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setSessions(prev => ({
        ...prev,
        [role]: {
          ...prev[role],
          loading: false,
          error: message,
        },
      }))
    }
  }, [input, session, activeRole, sessions, updateSession])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
      return
    }

    const history = sentHistory[activeRole]
    if (e.key === 'ArrowUp' && e.target instanceof HTMLTextAreaElement) {
      const atTop = e.target.selectionStart === 0
      if (atTop && history.length > 0) {
        e.preventDefault()
        const nextIdx = Math.min(historyIdx + 1, history.length - 1)
        if (historyIdx === -1) setHistoryDraft(input)
        setHistoryIdx(nextIdx)
        setInput(history[nextIdx])
      }
    }

    if (e.key === 'ArrowDown' && e.target instanceof HTMLTextAreaElement) {
      const atBottom = e.target.selectionStart === e.target.value.length
      if (atBottom && historyIdx >= 0) {
        e.preventDefault()
        const nextIdx = historyIdx - 1
        setHistoryIdx(nextIdx)
        setInput(nextIdx === -1 ? historyDraft : history[nextIdx])
      }
    }
  }

  const clearSession = () => {
    updateSession(activeRole, emptySession())
  }

  return (
    <div style={styles.root}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.sidebarHeader}>
          <span style={styles.logo}>⚡ Ascend</span>
          <span style={styles.logoSub}>AI Assistant</span>
        </div>

        <nav style={styles.nav}>
          <p style={styles.navLabel}>Switch User</p>
          {USERS.map(u => {
            const isActive = u.role === activeRole
            const s = sessions[u.role]
            return (
              <button
                key={u.role}
                onClick={() => setActiveRole(u.role)}
                style={{
                  ...styles.userBtn,
                  background: isActive ? u.color + '22' : 'transparent',
                  borderColor: isActive ? u.color : 'transparent',
                }}
              >
                <span style={{ ...styles.avatar, background: u.color }}>{u.initials}</span>
                <span style={styles.userInfo}>
                  <span style={{ ...styles.userName, color: isActive ? u.color : '#e2e8f0' }}>{u.role}</span>
                  <span style={styles.userEmail}>{u.email}</span>
                </span>
                {s.messages.length > 0 && (
                  <span style={{ ...styles.badge, background: u.color }}>{s.messages.length}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div style={styles.sidebarFooter}>
          <div style={styles.apiInfo}>
            <span style={styles.apiDot} />
            <span style={styles.apiText}>localhost:8080</span>
          </div>
        </div>
      </aside>

      {/* Main chat area */}
      <main style={styles.main}>
        {/* Header */}
        <header style={styles.header}>
          <div style={styles.headerLeft}>
            <span style={{ ...styles.avatar, background: activeUser.color, width: 36, height: 36, fontSize: 13 }}>
              {activeUser.initials}
            </span>
            <div>
              <p style={styles.headerRole}>{activeUser.role}</p>
              <p style={styles.headerEmail}>{activeUser.email}</p>
            </div>
            {session.sessionId && (
              <span style={styles.sessionTag}>
                session: {session.sessionId.slice(0, 8)}…
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={openAuditPanel} style={{ ...styles.clearBtn, color: auditOpen ? activeUser.color : '#64748b', borderColor: auditOpen ? activeUser.color : '#334155' }}>
              My Requests
            </button>
            {activeRole === 'Admin' && (
              <button onClick={openLogsPanel} style={{ ...styles.clearBtn, color: logsOpen ? '#6366f1' : '#64748b', borderColor: logsOpen ? '#6366f1' : '#334155' }}>
                Agent Logs
              </button>
            )}
            <button onClick={clearSession} style={styles.clearBtn} title="Clear conversation">
              New chat
            </button>
          </div>
        </header>

        {/* Messages */}
        <div style={styles.messages}>
          {session.messages.length === 0 && (
            <div style={styles.empty}>
              <p style={styles.emptyTitle}>Chat as {activeUser.role}</p>
              <p style={styles.emptyHint}>
                {activeUser.role === 'Admin' && 'Try: "Create a 2-step approval workflow for equipment purchases"'}
                {activeUser.role === 'Manager' && 'Try: "What approval requests are waiting for me?"'}
                {activeUser.role === 'Finance' && 'Try: "What approval requests are waiting for me?"'}
                {activeUser.role === 'VP' && 'Try: "What\'s in my approval inbox?"'}
                {activeUser.role === 'Requester' && 'Try: "I need to submit an approval request for a laptop purchase"'}
              </p>
            </div>
          )}

          {session.messages.map((msg, i) => (
            <div key={i} style={{ ...styles.msgRow, justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
              {msg.role === 'assistant' && (
                <span style={{ ...styles.avatar, background: '#334155', color: '#94a3b8', fontSize: 12, flexShrink: 0 }}>AI</span>
              )}
              <div style={{
                ...styles.bubble,
                background: msg.role === 'user' ? activeUser.color : '#1e293b',
                color: msg.role === 'user' ? '#fff' : '#e2e8f0',
                borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
              }}>
                <p style={styles.bubbleText}>{msg.content}</p>
                <p style={styles.bubbleTime}>{formatTime(msg.timestamp)}</p>
              </div>
              {msg.role === 'user' && (
                <span style={{ ...styles.avatar, background: activeUser.color, flexShrink: 0 }}>{activeUser.initials}</span>
              )}
            </div>
          ))}

          {session.loading && (
            <div style={{ ...styles.msgRow, justifyContent: 'flex-start' }}>
              <span style={{ ...styles.avatar, background: '#334155', color: '#94a3b8', fontSize: 12 }}>AI</span>
              <div style={{ ...styles.bubble, background: '#1e293b' }}>
                <span className="typing-dots">
                  <span /><span /><span />
                </span>
              </div>
            </div>
          )}

          {session.error && (
            <div style={styles.errorBar}>
              {session.error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div style={styles.inputArea}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message as ${activeUser.role}… (Enter to send, Shift+Enter for newline)`}
            rows={3}
            style={styles.textarea}
            disabled={session.loading}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || session.loading}
            style={{
              ...styles.sendBtn,
              background: !input.trim() || session.loading ? '#334155' : activeUser.color,
            }}
          >
            ↑
          </button>
        </div>
      </main>

      {/* Audit panel */}
      {auditOpen && (
        <aside style={styles.auditPanel}>
          <div style={styles.auditHeader}>
            <span style={styles.auditTitle}>My Requests</span>
            <button onClick={() => setAuditOpen(false)} style={styles.auditClose}>✕</button>
          </div>

          {requestsLoading && <p style={styles.auditHint}>Loading…</p>}
          {!requestsLoading && requests.length === 0 && (
            <p style={styles.auditHint}>No requests found for {activeUser.role}.</p>
          )}

          {!selectedRequest ? (
            <div style={styles.auditList}>
              {requests.map(req => (
                <button
                  key={req.id}
                  onClick={() => selectRequest(req)}
                  style={styles.requestRow}
                >
                  <span style={{ ...styles.statusDot, background: statusColor(req.status) }} />
                  <span style={styles.requestInfo}>
                    <span style={styles.requestTitle}>{req.title || '(untitled)'}</span>
                    <span style={styles.requestMeta}>{req.status} · {fmtDate(req.createdAt)}</span>
                  </span>
                  <span style={styles.chevron}>›</span>
                </button>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <button onClick={() => setSelectedRequest(null)} style={styles.backBtn}>← Back to requests</button>
              <div style={styles.auditDetail}>
                <p style={styles.auditDetailTitle}>{selectedRequest.title || '(untitled)'}</p>
                <span style={{ ...styles.statusBadge, background: statusColor(selectedRequest.status) + '33', color: statusColor(selectedRequest.status) }}>
                  {selectedRequest.status}
                </span>
              </div>
              <div style={styles.auditList}>
                {auditLoading && <p style={styles.auditHint}>Loading audit trail…</p>}
                {!auditLoading && auditEntries.length === 0 && (
                  <p style={styles.auditHint}>No audit entries found.</p>
                )}
                {auditEntries.map((entry, i) => (
                  <div key={entry.id} style={styles.auditEntry}>
                    <div style={styles.auditEntryLeft}>
                      <span style={{ ...styles.auditDot, background: actionColor(entry.action) }} />
                      {i < auditEntries.length - 1 && <span style={styles.auditLine} />}
                    </div>
                    <div style={styles.auditEntryBody}>
                      <span style={{ ...styles.auditAction, color: actionColor(entry.action) }}>{entry.action}</span>
                      <span style={styles.auditTime}>{fmtDate(entry.createdAt)}</span>
                      {entry.details && Object.keys(entry.details).length > 0 && (
                        <pre style={styles.auditDetails}>{JSON.stringify(entry.details, null, 2)}</pre>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}
      {/* Agent logs panel (admin only) */}
      {logsOpen && activeRole === 'Admin' && (
        <aside style={styles.auditPanel}>
          <div style={styles.auditHeader}>
            <span style={styles.auditTitle}>Agent Logs</span>
            <button onClick={() => setLogsOpen(false)} style={styles.auditClose}>✕</button>
          </div>

          {logsLoading && <p style={styles.auditHint}>Loading…</p>}
          {!logsLoading && agentLogs.length === 0 && (
            <p style={styles.auditHint}>No agent logs found.</p>
          )}

          <div style={styles.auditList}>
            {agentLogs.map(log => {
              const isOpen = expandedLog === log.id
              const toolCalls = Array.isArray(log.toolCalls) ? log.toolCalls : []
              return (
                <div key={log.id} style={styles.logCard}>
                  <button onClick={() => setExpandedLog(isOpen ? null : log.id)} style={styles.logHeader}>
                    <span style={styles.logMsg}>{log.userMessage}</span>
                    <span style={styles.logMeta}>{fmtDate(log.createdAt)} · {log.durationMs}ms {toolCalls.length > 0 && `· ${toolCalls.length} tool${toolCalls.length > 1 ? 's' : ''}`}</span>
                    <span style={{ color: '#475569', fontSize: 12 }}>{isOpen ? '▲' : '▼'}</span>
                  </button>
                  {isOpen && (
                    <div style={styles.logBody}>
                      {toolCalls.length > 0 && (
                        <div style={styles.logSection}>
                          <p style={styles.logSectionLabel}>Tool calls</p>
                          {toolCalls.map((tc, i) => (
                            <pre key={i} style={styles.auditDetails}>{JSON.stringify(tc, null, 2)}</pre>
                          ))}
                        </div>
                      )}
                      <div style={styles.logSection}>
                        <p style={styles.logSectionLabel}>Response</p>
                        <p style={styles.logResponse}>{log.assistantResponse}</p>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </aside>
      )}
    </div>
  )
}

function statusColor(status: string): string {
  switch (status) {
    case 'APPROVED': return '#10b981'
    case 'REJECTED': return '#ef4444'
    case 'PENDING': return '#f59e0b'
    case 'CHANGES_REQUESTED': return '#6366f1'
    case 'CANCELLED': return '#64748b'
    default: return '#64748b'
  }
}

function actionColor(action: string): string {
  if (action.includes('APPROVED') || action.includes('SUBMITTED')) return '#10b981'
  if (action.includes('REJECTED') || action.includes('CANCELLED')) return '#ef4444'
  if (action.includes('ESCALAT')) return '#f59e0b'
  if (action.includes('CHANGES')) return '#6366f1'
  return '#94a3b8'
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    height: '100vh',
    background: '#0f172a',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    color: '#e2e8f0',
    overflow: 'hidden',
  },
  sidebar: {
    width: 240,
    background: '#0f172a',
    borderRight: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
  },
  sidebarHeader: {
    padding: '20px 16px 12px',
    borderBottom: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  logo: { fontSize: 18, fontWeight: 700, color: '#f8fafc', letterSpacing: -0.5 },
  logoSub: { fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1 },
  nav: { flex: 1, padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: 4 },
  navLabel: { fontSize: 11, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.8, padding: '0 8px', marginBottom: 4 },
  userBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid',
    cursor: 'pointer',
    transition: 'all 0.15s',
    textAlign: 'left',
    width: '100%',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 11,
    fontWeight: 700,
    color: '#fff',
    flexShrink: 0,
  },
  userInfo: { display: 'flex', flexDirection: 'column', gap: 1, flex: 1, minWidth: 0 },
  userName: { fontSize: 13, fontWeight: 600 },
  userEmail: { fontSize: 10, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    fontSize: 10,
    fontWeight: 700,
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 4px',
  },
  sidebarFooter: { padding: '12px 16px', borderTop: '1px solid #1e293b' },
  apiInfo: { display: 'flex', alignItems: 'center', gap: 6 },
  apiDot: { width: 6, height: 6, borderRadius: '50%', background: '#10b981', flexShrink: 0 },
  apiText: { fontSize: 11, color: '#64748b' },

  main: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  header: {
    padding: '12px 20px',
    borderBottom: '1px solid #1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
    background: '#0f172a',
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 12 },
  headerRole: { fontSize: 15, fontWeight: 600, color: '#f8fafc', margin: 0 },
  headerEmail: { fontSize: 12, color: '#64748b', margin: 0 },
  sessionTag: {
    fontSize: 10,
    color: '#475569',
    background: '#1e293b',
    padding: '2px 8px',
    borderRadius: 4,
    fontFamily: 'monospace',
  },
  clearBtn: {
    fontSize: 12,
    color: '#64748b',
    background: 'transparent',
    border: '1px solid #334155',
    borderRadius: 6,
    padding: '5px 12px',
    cursor: 'pointer',
  },

  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  empty: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: 600, color: '#475569' },
  emptyHint: { fontSize: 14, color: '#334155', maxWidth: 400, textAlign: 'center', fontStyle: 'italic' },

  msgRow: { display: 'flex', alignItems: 'flex-end', gap: 8 },
  bubble: { maxWidth: '70%', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 4 },
  bubbleText: { margin: 0, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
  bubbleTime: { margin: 0, fontSize: 10, opacity: 0.5, alignSelf: 'flex-end' },

  errorBar: {
    background: '#450a0a',
    border: '1px solid #7f1d1d',
    color: '#fca5a5',
    borderRadius: 8,
    padding: '10px 14px',
    fontSize: 13,
  },

  inputArea: {
    padding: '12px 20px',
    borderTop: '1px solid #1e293b',
    display: 'flex',
    gap: 10,
    alignItems: 'flex-end',
    flexShrink: 0,
    background: '#0f172a',
  },
  textarea: {
    flex: 1,
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 12,
    color: '#e2e8f0',
    fontSize: 14,
    padding: '10px 14px',
    resize: 'vertical',
    outline: 'none',
    fontFamily: 'inherit',
    lineHeight: 1.5,
    minHeight: 80,
    maxHeight: 400,
    overflowY: 'auto',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    border: 'none',
    color: '#fff',
    fontSize: 18,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'background 0.15s',
  },

  auditPanel: {
    width: 320,
    background: '#0f172a',
    borderLeft: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    flexShrink: 0,
  },
  auditHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 16px',
    borderBottom: '1px solid #1e293b',
    flexShrink: 0,
  },
  auditTitle: { fontSize: 14, fontWeight: 600, color: '#f8fafc' },
  auditClose: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    fontSize: 16,
    cursor: 'pointer',
    padding: 4,
    lineHeight: 1,
  },
  auditHint: { fontSize: 13, color: '#475569', padding: '16px', margin: 0 },
  auditList: { flex: 1, overflowY: 'auto', padding: '8px' },
  requestRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '10px 8px',
    background: 'transparent',
    border: '1px solid transparent',
    borderRadius: 8,
    cursor: 'pointer',
    textAlign: 'left',
    marginBottom: 2,
  },
  statusDot: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  requestInfo: { display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 },
  requestTitle: { fontSize: 13, fontWeight: 500, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  requestMeta: { fontSize: 11, color: '#475569' },
  chevron: { color: '#334155', fontSize: 18 },

  backBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    fontSize: 12,
    cursor: 'pointer',
    padding: '10px 16px',
    textAlign: 'left',
    borderBottom: '1px solid #1e293b',
    flexShrink: 0,
  },
  auditDetail: {
    padding: '12px 16px',
    borderBottom: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    flexShrink: 0,
  },
  auditDetailTitle: { margin: 0, fontSize: 13, fontWeight: 600, color: '#e2e8f0' },
  statusBadge: { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, alignSelf: 'flex-start' },

  auditEntry: { display: 'flex', gap: 10, padding: '4px 8px' },
  auditEntryLeft: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 12, flexShrink: 0 },
  auditDot: { width: 10, height: 10, borderRadius: '50%', flexShrink: 0, marginTop: 4 },
  auditLine: { flex: 1, width: 2, background: '#1e293b', margin: '4px 0' },
  auditEntryBody: { flex: 1, paddingBottom: 12, display: 'flex', flexDirection: 'column', gap: 2 },
  auditAction: { fontSize: 12, fontWeight: 600, letterSpacing: 0.3 },
  auditTime: { fontSize: 11, color: '#475569' },
  auditDetails: {
    margin: '4px 0 0',
    fontSize: 10,
    color: '#64748b',
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 4,
    padding: '6px 8px',
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    fontFamily: 'monospace',
  },

  logCard: {
    border: '1px solid #1e293b',
    borderRadius: 8,
    marginBottom: 6,
    overflow: 'hidden',
  },
  logHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    width: '100%',
    padding: '10px 12px',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    textAlign: 'left',
  },
  logMsg: {
    fontSize: 12,
    fontWeight: 500,
    color: '#e2e8f0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  logMeta: { fontSize: 11, color: '#475569' },
  logBody: { borderTop: '1px solid #1e293b', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 },
  logSection: { display: 'flex', flexDirection: 'column', gap: 4 },
  logSectionLabel: { margin: 0, fontSize: 10, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: 0.8, color: '#475569' },
  logResponse: { margin: 0, fontSize: 12, color: '#94a3b8', lineHeight: 1.5, whiteSpace: 'pre-wrap' as const },
}
