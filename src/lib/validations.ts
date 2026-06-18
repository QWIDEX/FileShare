import { z } from 'zod'

export const registerSchema = z.object({
  companyName: z.string().min(2, 'Назва компанії мінімум 2 символи').max(100),
  name: z.string().min(2, 'Ім\'я мінімум 2 символи').max(100),
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Пароль мінімум 8 символів'),
})

export const loginSchema = z.object({
  email: z.string().email('Невірний email'),
  password: z.string().min(1, 'Введіть пароль'),
})

export const createTeamSchema = z.object({
  name: z.string().min(2, 'Назва команди мінімум 2 символи').max(100),
  description: z.string().max(500).optional(),
  leaderId: z.string().min(1, 'Оберіть лідера команди'),
})

export const inviteUserSchema = z.object({
  email: z.string().email('Невірний email'),
  role: z.enum(['MANAGER', 'EMPLOYEE']),
})

export const uploadFileSchema = z.object({
  description: z.string().max(500).optional(),
  teamIds: z.array(z.string()).optional(),
})

export const addCommentSchema = z.object({
  content: z.string().min(1, 'Коментар не може бути пустим').max(1000),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type CreateTeamInput = z.infer<typeof createTeamSchema>
export type InviteUserInput = z.infer<typeof inviteUserSchema>
export type UploadFileInput = z.infer<typeof uploadFileSchema>
export type AddCommentInput = z.infer<typeof addCommentSchema>
