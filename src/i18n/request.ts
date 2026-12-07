import { cookies } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import enMessages from '../../messages/en.json'
import ukMessages from '../../messages/uk.json'
import {
  defaultLocale,
  isLocale,
  localeCookieName,
} from './config'

export default getRequestConfig(async () => {
  const localeCookie = (await cookies()).get(localeCookieName)?.value
  const locale = isLocale(localeCookie) ? localeCookie : defaultLocale

  return {
    locale,
    messages: locale === 'en' ? enMessages : ukMessages,
  }
})
