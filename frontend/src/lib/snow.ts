/**
 * The seasonal snow layer runs for the whole of December (local time) and then
 * removes itself. The visitor's choice is remembered between visits.
 */
export const isChristmasSeason = (d: Date = new Date()): boolean =>
  d.getMonth() === 11 // December 1st through the 31st

const KEY = "dtqs-snow"
export const SNOW_EVENT = "dtqs-snow-change"

const storage = (): Storage | null => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Snow falls unless the visitor has turned it off. */
export const readSnowPref = (): boolean => storage()?.getItem(KEY) !== "off"

/**
 * Remember the choice, mirror it on <html> so CSS cuts the layer at once, and
 * tell every mounted component.
 */
export const applySnowPref = (on: boolean): void => {
  storage()?.setItem(KEY, on ? "on" : "off")
  document.documentElement.setAttribute("data-snow", on ? "on" : "off")
  window.dispatchEvent(new Event(SNOW_EVENT))
}
