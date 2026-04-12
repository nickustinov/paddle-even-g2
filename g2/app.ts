import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { appendEventLog } from '../_shared/log'
import { TICK_MS } from './layout'
import { game, setBridge, resetGame, loadHighScore, saveHighScore } from './state'
import { tick } from './game'
import { initDisplay, pushFrame, showSplash } from './renderer'
import { onEvenHubEvent, setStartGame } from './events'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function gameLoop(): Promise<void> {
  appendEventLog('Paddle: game loop started')
  while (game.running) {
    const start = Date.now()

    tick()
    await pushFrame()

    const elapsed = Date.now() - start
    await sleep(Math.max(0, TICK_MS - elapsed))
  }

  if (game.quit) {
    game.quit = false
    await showSplash()
    appendEventLog('Paddle: quit to menu')
  } else if (game.over) {
    if (game.playerScore >= 7) {
      game.highScore++
      saveHighScore()
    }
    await pushFrame()
    appendEventLog(`Paddle: game over ${game.playerScore}-${game.aiScore}`)
  }
}

export function startGame(): void {
  if (game.running) return
  if (game.over) {
    game.over = false
    void showSplash()
    appendEventLog('Paddle: back to splash')
    return
  }
  resetGame()
  void pushFrame().then(() => {
    void gameLoop()
  })
  appendEventLog('Paddle: new game started')
}

export async function initApp(appBridge: EvenAppBridge): Promise<void> {
  setBridge(appBridge)
  await loadHighScore()
  setStartGame(startGame)

  appBridge.onEvenHubEvent((event) => {
    onEvenHubEvent(event)
  })

  await initDisplay()
  await pushFrame()
  appendEventLog('Paddle: ready. Tap to start.')
}
