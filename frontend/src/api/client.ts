import axios, { AxiosError } from "axios"

const TOKEN_KEY = "dtqs.token"

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:4000/api",
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event("dtqs:unauthorized"))
    }
    return Promise.reject(error)
  }
)

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function apiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as
      | { error?: { message?: string; details?: { message?: string }[] } }
      | undefined
    if (body?.error?.details?.length) {
      return body.error.details.map((item) => item.message).filter(Boolean).join(", ")
    }
    if (body?.error?.message) return body.error.message
    if (!error.response) return "Cannot reach the API. Is the backend running?"
  }
  return error instanceof Error ? error.message : "Something went wrong"
}
