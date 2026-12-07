import { z } from 'zod'

export interface ValidationMessages {
  min2: string
  companyNameMin: string
  nameMin: string
  emailInvalid: string
  passwordMin: string
  min8: string
  passwordRequired: string
  companyNameMax: string
  nameMax: string
  teamNameMin: string
  teamNameMax: string
  teamDescriptionMax: string
  leaderRequired: string
  roleInvalid: string
  fileDescriptionMax: string
  commentRequired: string
  commentMax: string
}

export function getValidationMessages(
  t: (key: keyof ValidationMessages) => string
): ValidationMessages {
  return {
    min2: t('min2'),
    companyNameMin: t('companyNameMin'),
    nameMin: t('nameMin'),
    emailInvalid: t('emailInvalid'),
    passwordMin: t('passwordMin'),
    min8: t('min8'),
    passwordRequired: t('passwordRequired'),
    companyNameMax: t('companyNameMax'),
    nameMax: t('nameMax'),
    teamNameMin: t('teamNameMin'),
    teamNameMax: t('teamNameMax'),
    teamDescriptionMax: t('teamDescriptionMax'),
    leaderRequired: t('leaderRequired'),
    roleInvalid: t('roleInvalid'),
    fileDescriptionMax: t('fileDescriptionMax'),
    commentRequired: t('commentRequired'),
    commentMax: t('commentMax'),
  }
}

export const createRegisterSchema = (messages: ValidationMessages) => z.object({
  companyName: z.string().min(2, messages.companyNameMin).max(100, messages.companyNameMax),
  name: z.string().min(2, messages.nameMin).max(100, messages.nameMax),
  email: z.string().email(messages.emailInvalid),
  password: z.string().min(8, messages.passwordMin),
})

export const createInviteRegistrationSchema = (messages: ValidationMessages) => z.object({
  email: z.string().email(messages.emailInvalid),
  password: z.string().min(8, messages.passwordMin),
})

export const createLoginSchema = (messages: ValidationMessages) => z.object({
  email: z.string().email(messages.emailInvalid),
  password: z.string().min(1, messages.passwordRequired),
})

export const createTeamSchema = (messages: ValidationMessages) => z.object({
  name: z.string().min(2, messages.teamNameMin).max(100, messages.teamNameMax),
  description: z.string().max(500, messages.teamDescriptionMax).optional(),
  leaderId: z.string().min(1, messages.leaderRequired),
})

export const createInviteUserSchema = (messages: ValidationMessages) => z.object({
  email: z.string().email(messages.emailInvalid),
  role: z.enum(['MANAGER', 'EMPLOYEE'], {
    errorMap: () => ({ message: messages.roleInvalid }),
  }),
})

export const createUploadFileSchema = (messages: ValidationMessages) => z.object({
  description: z.string().max(500, messages.fileDescriptionMax).optional(),
  teamIds: z.array(z.string()).optional(),
})

export const createAddCommentSchema = (messages: ValidationMessages) => z.object({
  content: z.string().min(1, messages.commentRequired).max(1000, messages.commentMax),
})

export type RegisterInput = z.infer<ReturnType<typeof createRegisterSchema>>
export type InviteRegistrationInput = z.infer<ReturnType<typeof createInviteRegistrationSchema>>
export type LoginInput = z.infer<ReturnType<typeof createLoginSchema>>
export type CreateTeamInput = z.infer<ReturnType<typeof createTeamSchema>>
export type InviteUserInput = z.infer<ReturnType<typeof createInviteUserSchema>>
export type UploadFileInput = z.infer<ReturnType<typeof createUploadFileSchema>>
export type AddCommentInput = z.infer<ReturnType<typeof createAddCommentSchema>>
