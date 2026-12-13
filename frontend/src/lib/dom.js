/**
 * Open the browser's calendar when anywhere in a date field is clicked, not only the
 * small icon. showPicker() is missing in older browsers and throws in some contexts
 * (e.g. cross-origin iframes); either way the field still works by typing.
 */
export function openPicker(e) {
  try {
    e.currentTarget.showPicker?.()
  } catch {
    // ignore: typing the date still works
  }
}
