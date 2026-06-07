export type Role = 'Admin' | 'Manager' | 'Finance' | 'VP' | 'Requester'

export interface UserProfile {
  role: Role
  email: string
  color: string
  initials: string
}

export interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export interface UserSession {
  token: string | null
  sessionId: string | null
  messages: Message[]
  loading: boolean
  error: string | null
}
