import type { AppModule } from '../_shared/app-types'

function updateStatus(text: string) {
  console.log(`[ui] ${text}`)
  const el = document.getElementById('status')
  if (el) el.textContent = text
}

// Lemon Squeezy overlay checkout. lemon.js's auto-scan runs at
// DOMContentLoaded; we drive the overlay programmatically and call Setup()
// to register an event handler \u2013 without it the close-X postMessage from
// the overlay iframe has no listener and the X appears dead.
type LemonSqueezy = {
  Setup: (opts: { eventHandler: (event: { event: string }) => void }) => void
  Url: { Open: (url: string) => void; Close: () => void }
  Refresh: () => void
}

declare global {
  interface Window {
    createLemonSqueezy?: () => void
    LemonSqueezy?: LemonSqueezy
  }
}

async function ensureLemonReady(): Promise<LemonSqueezy | null> {
  const start = Date.now()
  while (Date.now() - start < 4000) {
    if (window.LemonSqueezy) return window.LemonSqueezy
    if (window.createLemonSqueezy) {
      window.createLemonSqueezy()
      if (window.LemonSqueezy) return window.LemonSqueezy
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  return null
}

function setupCoffeeButton() {
  const btn = document.getElementById('coffee-btn') as HTMLAnchorElement | null
  if (!btn) return
  const url = btn.href
  void ensureLemonReady().then((ls) => {
    if (ls) ls.Setup({ eventHandler: () => {} })
  })
  btn.addEventListener('click', (e) => {
    e.preventDefault()
    void ensureLemonReady().then((ls) => {
      if (ls) ls.Url.Open(url)
      else window.open(url, '_blank')
    })
  })
}

async function boot() {
  const module = await import('../g2/index')
  const app: AppModule = module.app ?? module.default

  document.title = `${app.name} \u2013 Even G2`
  updateStatus(app.initialStatus ?? `${app.name} app ready`)

  const actions = await app.createActions(updateStatus)
  await actions.connect()

  setupCoffeeButton()
}

void boot().catch((error) => {
  console.error('[app-loader] boot failed', error)
  updateStatus('App boot failed')
})
