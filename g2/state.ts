import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { COLS, ROWS, PADDLE_H, BALL_SPEED_INIT } from './layout'

export type GameState = {
  playerY: number
  aiY: number
  ballX: number
  ballY: number
  ballDx: number
  ballDy: number
  ballSpeed: number
  playerScore: number
  aiScore: number
  running: boolean
  over: boolean
  quit: boolean
  rally: number
  highScore: number
  aiTargetOffset: number
}

const HIGH_SCORE_KEY = 'paddle_high_score'

export async function loadHighScore(): Promise<void> {
  if (!bridge) return
  const value = await bridge.getLocalStorage(HIGH_SCORE_KEY)
  if (value) {
    const parsed = parseInt(value, 10)
    if (!isNaN(parsed)) game.highScore = parsed
  }
}

export function saveHighScore(): void {
  if (bridge) {
    void bridge.setLocalStorage(HIGH_SCORE_KEY, String(game.highScore))
  }
}

export function resetGame(): void {
  game.playerY = (ROWS - PADDLE_H) / 2
  game.aiY = (ROWS - PADDLE_H) / 2
  game.playerScore = 0
  game.aiScore = 0
  game.rally = 0
  game.running = true
  game.over = false
  game.quit = false
  serveBall()
}

export function serveBall(): void {
  game.ballX = COLS / 2
  game.ballY = ROWS / 2
  game.ballSpeed = BALL_SPEED_INIT
  game.rally = 0
  game.aiTargetOffset = 0
  const angle = (Math.random() - 0.5) * Math.PI / 3
  const dir = Math.random() > 0.5 ? 1 : -1
  game.ballDx = dir * Math.cos(angle)
  game.ballDy = Math.sin(angle)
}

export const game: GameState = {
  playerY: (ROWS - PADDLE_H) / 2,
  aiY: (ROWS - PADDLE_H) / 2,
  ballX: COLS / 2,
  ballY: ROWS / 2,
  ballDx: 1,
  ballDy: 0,
  ballSpeed: BALL_SPEED_INIT,
  playerScore: 0,
  aiScore: 0,
  running: false,
  over: false,
  quit: false,
  rally: 0,
  highScore: 0,
  aiTargetOffset: 0,
}

export let bridge: EvenAppBridge | null = null

export function setBridge(b: EvenAppBridge): void {
  bridge = b
}
