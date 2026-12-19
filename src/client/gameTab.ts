/**
 * Opens the game website in a new tab as soon as the die picks a game.
 *
 * Browsers allow window.open only shortly after a click, and the jingle plus
 * the 2.6s roll can take longer than that. So the tab is opened at the click
 * that starts the roll (showing waiting.html) and is then sent to the game URL
 * when the result is ready. If the browser blocks the tab, the draw modal
 * still shows a normal link to the game.
 */

const WAITING_URL = './waiting.html'

let pendingTab: Window | null = null

export function prepareGameTab(): boolean {
  closeWaitingTab()
  try {
    const tab = window.open(WAITING_URL, '_blank')
    if (!tab) return false
    pendingTab = tab
    // Remove the back-reference; navigation through `tab` still works.
    try {
      tab.opener = null
    } catch {
      // Ignore: some browsers make opener read-only.
    }
    return true
  } catch {
    pendingTab = null
    return false
  }
}

export function openGameInPendingTab(url: string): void {
  if (!url) {
    closeWaitingTab()
    return
  }
  const tab = pendingTab
  pendingTab = null
  if (tab && !tab.closed) {
    try {
      tab.location.href = url
      return
    } catch {
      // Fall through and try a fresh tab.
    }
  }
  try {
    window.open(url, '_blank', 'noopener,noreferrer')
  } catch {
    // Popup blocked: the draw modal offers a direct link.
  }
}

export function closeWaitingTab(): void {
  if (pendingTab && !pendingTab.closed) {
    try {
      pendingTab.close()
    } catch {
      // Nothing to close.
    }
  }
  pendingTab = null
}
