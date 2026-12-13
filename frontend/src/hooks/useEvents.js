import { useCallback, useEffect, useState } from 'react'
import { searchEvents } from '../api/events.js'
import { getErrorMessage, isCancelled } from '../api/errors.js'

/**
 * Loads upcoming events for the given filters. Older requests are aborted when
 * the filters change, so a slow response can never overwrite a newer one.
 * `loading` is derived: it is true until a result for the CURRENT request key
 * arrives, and `events` stays on screen meanwhile (no flash of skeletons).
 */
export function useEvents(filters) {
  const [nonce, setNonce] = useState(0)
  const [result, setResult] = useState({ requestKey: null, events: null, error: null })
  const requestKey = `${nonce}:${JSON.stringify(filters)}`

  useEffect(() => {
    const controller = new AbortController()
    const params = JSON.parse(requestKey.slice(requestKey.indexOf(':') + 1))
    searchEvents(params, { signal: controller.signal })
      .then((events) => setResult({ requestKey, events, error: null }))
      .catch((error) => {
        if (isCancelled(error)) return
        setResult((r) => ({ ...r, requestKey, error: getErrorMessage(error) }))
      })
    return () => controller.abort()
  }, [requestKey])

  const loading = result.requestKey !== requestKey
  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { events: result.events, loading, error: loading ? null : result.error, reload }
}