// After signing in, return to the page the person was originally trying to reach.
export const redirectTarget = (from) => (from ? `${from.pathname}${from.search ?? ''}` : '/')