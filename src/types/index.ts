export type Role = 'ADMIN' | 'MANAGER' | 'EMPLOYEE'

export interface Company {
  id: string
  name: string
  slug: string
  createdAt: Date
  updatedAt: Date
}

export interface User {
  id: string
  email: string
  name: string
  role: Role
  avatarUrl?: string | null
  companyId: string
  company?: Company
  createdAt: Date
  updatedAt: Date
}

export interface Team {
  id: string
  name: string
  description?: string | null
  companyId: string
  leaderId: string
  leader?: User
  members?: TeamMember[]
  createdAt: Date
  updatedAt: Date
}

export interface TeamMember {
  id: string
  teamId: string
  userId: string
  user?: User
  joinedAt: Date
}

export interface File {
  id: string
  name: string
  originalName: string
  mimeType: string
  size: number
  storagePath: string
  publicUrl?: string | null
  description?: string | null
  companyId: string
  uploadedById: string
  uploadedBy?: User
  comments?: Comment[]
  teamAccess?: FileTeamAccess[]
  createdAt: Date
  updatedAt: Date
}

export interface FileTeamAccess {
  id: string
  fileId: string
  teamId: string
  team?: Team
  createdAt: Date
}

export interface Comment {
  id: string
  content: string
  fileId: string
  authorId: string
  author?: User
  createdAt: Date
  updatedAt: Date
}

export interface Invite {
  id: string
  email: string
  role: Role
  token: string
  accepted: boolean
  expiresAt: Date
  companyId: string
  senderId: string
  createdAt: Date
}

export interface ApiResponse<T = unknown> {
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}
