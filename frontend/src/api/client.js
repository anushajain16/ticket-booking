import axios from 'axios'

export const TOKEN_KEY = 'admit.token'

// localStorage can throw (private mode, blocked storage), so every access is guarded.
export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export function storeToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    /* session just won't survive a reload */
  }
}
export function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* nothing to clear */
  }
}

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api',
  timeout: 15000,
})

// Attach the Bearer token to every request.
client.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// The auth context registers a handler here, so this module stays free of React
// and routing. A 401 on a request that carried a token means the session expired.
let onUnauthorized = () => {}
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const sentToken = Boolean(error.config?.headers?.Authorization)
    const isLogin = error.config?.url?.includes('/auth/login')
    if (error.response?.status === 401 && sentToken && !isLogin) onUnauthorized()
    return Promise.reject(error)
  },
)

export default client