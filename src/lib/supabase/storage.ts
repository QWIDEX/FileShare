import { createClient } from './client'
import { createServerClient } from './server'
const BUCKET_NAME = 'company-files'

/**
 * Загружает файл в storage и возвращает path.
 * Signed URL не получаем здесь — нужно сначала сохранить
 * файл в БД (FileTeamAccess), иначе политика SELECT заблокирует.
 */
export async function uploadFile(
  file: File,
  companyId: string,
  teamId: string,
  userId: string
): Promise<{ path: string } | null> {
  const supabase = createClient()
  const ext = file.name.split('.').pop()
  const fileName = `${companyId}/${teamId}/${userId}/${Date.now()}.${ext}`

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) {
    console.error('Upload error:', error)
    return null
  }

  return { path: data.path }
}

export async function deleteFile(storagePath: string): Promise<boolean> {
  const supabase = createClient()
  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .remove([storagePath])

  if (error) {
    console.error('Delete error:', error)
    return false
  }
  return true
}

export async function getSignedUrl(
  storagePath: string,
  expiresIn = 3600
): Promise<string | null> {
  const supabase = createServerClient()
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrl(storagePath, expiresIn)

  if (error) {
    console.error('Signed URL error:', error)
    return null
  }
  return data.signedUrl
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}