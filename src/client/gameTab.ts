/**
 * Opens the game website in a new tab when the die reveals the result.
 *
 * The call happens about 2.6 seconds after the click that starts the roll,
 * inside the browser's user-activation window. When the jingle plays to its
 * natural end there is no recent click, so the draw modal waits for a
 * «Lancia il dado» click before rolling; that click makes the automatic tab
 * opening reliable. If the browser still blocks the tab, the draw modal
 * always offers the «Apri il gioco» link.
 */

export function openGameTab(url: string): void {
  if (!url) return
  try {
    window.open(url, '_blank', 'noopener,noreferrer')
  } catch {
    // Popup blocked: the draw modal offers a direct link.
  }
}
