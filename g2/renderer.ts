import {
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  RebuildPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
} from '@evenrealities/even_hub_sdk'
import { appendEventLog } from '../_shared/log'
import {
  DISPLAY_WIDTH, DISPLAY_HEIGHT,
  COLS, ROWS,
  PADDLE_H, PADDLE_COL_LEFT, PADDLE_COL_RIGHT, CENTER_COL,
  WIN_SCORE,
} from './layout'
import { game, bridge } from './state'

// ---------------------------------------------------------------------------
// Unicode characters
// ---------------------------------------------------------------------------

const EMPTY = '\u3000'  // ideographic space (fullwidth, same width as CJK chars)
const PADDLE = '\u2588' // █ full block
const BALL = '\u25CF'   // ●
const CENTER = '\u2502' // │ light vertical

// ---------------------------------------------------------------------------
// Logo image
// ---------------------------------------------------------------------------

const LOGO_W = 200
const LOGO_H = 100
const LOGO_X = Math.floor((DISPLAY_WIDTH - LOGO_W) / 2)
const LOGO_Y = 70

let logoBytes: number[] | null = null
let gameoverBytes: number[] | null = null

async function loadImage(url: string, name: string): Promise<number[] | null> {
  try {
    const res = await fetch(url)
    const buf = await res.arrayBuffer()
    return Array.from(new Uint8Array(buf))
  } catch {
    appendEventLog(`Paddle: failed to load ${name}`)
    return null
  }
}

// String literals in new URL() are required for Vite to detect and bundle these assets
const logoUrl = new URL('./logo.png', import.meta.url).href
const gameoverUrl = new URL('./gameover.png', import.meta.url).href

async function loadImages(): Promise<void> {
  if (!logoBytes) logoBytes = await loadImage(logoUrl, 'logo.png')
  if (!gameoverBytes) gameoverBytes = await loadImage(gameoverUrl, 'gameover.png')
}

async function pushImage(bytes: number[] | null): Promise<void> {
  if (!bridge || !bytes) return
  await bridge.updateImageRawData(
    new ImageRawDataUpdate({
      containerID: 2,
      containerName: 'img',
      imageData: bytes,
    }),
  )
}

// ---------------------------------------------------------------------------
// Page layouts
// ---------------------------------------------------------------------------

let startupRendered = false
let pageSetUp = false

type PageMode = 'splash' | 'game' | 'gameover'
let currentPage: PageMode = 'splash'

function splashText(): string {
  return `Wins: ${game.highScore} \u00B7 Tap to start`
}

function gameOverText(): string {
  const won = game.playerScore >= WIN_SCORE
  const label = won ? 'You win!' : 'You lose'
  return `${label} ${game.playerScore}\u2013${game.aiScore} \u00B7 Wins: ${game.highScore}`
}

function buildImagePage(text: string, textX: number): object {
  return {
    containerTotalNum: 3,
    textObject: [
      new TextContainerProperty({
        containerID: 1,
        containerName: 'evt',
        content: ' ',
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 1,
        paddingLength: 0,
      }),
      new TextContainerProperty({
        containerID: 3,
        containerName: 'info',
        content: text,
        xPosition: textX,
        yPosition: LOGO_Y + LOGO_H + 15,
        width: DISPLAY_WIDTH - textX,
        height: DISPLAY_HEIGHT - LOGO_Y - LOGO_H - 15,
        isEventCapture: 0,
        paddingLength: 0,
      }),
    ],
    imageObject: [
      new ImageContainerProperty({
        containerID: 2,
        containerName: 'img',
        xPosition: LOGO_X,
        yPosition: LOGO_Y,
        width: LOGO_W,
        height: LOGO_H,
      }),
    ],
  }
}

async function setupSplashPage(): Promise<void> {
  if (!bridge) return
  const config = buildImagePage(splashText(), 206)

  if (!startupRendered) {
    await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(config))
    startupRendered = true
  } else {
    await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  }
  pageSetUp = true
  currentPage = 'splash'

  await pushImage(logoBytes)
}

async function setupGameOverPage(): Promise<void> {
  if (!bridge) return
  const config = buildImagePage(gameOverText(), 120)
  await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  pageSetUp = true
  currentPage = 'gameover'

  await pushImage(gameoverBytes)
}

const CENTER_X = Math.floor(DISPLAY_WIDTH / 2)
const SCORE_W = 30
const SCORE_H = 32

async function setupGamePage(initialContent: string): Promise<void> {
  if (!bridge) return
  const config = {
    containerTotalNum: 4,
    textObject: [
      new TextContainerProperty({
        containerID: 1,
        containerName: 'evt',
        content: ' ',
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 1,
        paddingLength: 0,
      }),
      new TextContainerProperty({
        containerID: 2,
        containerName: 'screen',
        content: initialContent,
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 0,
        paddingLength: 0,
        borderWidth: 1,
        borderColor: 10,
        borderRadius: 4,
      }),
      new TextContainerProperty({
        containerID: 3,
        containerName: 'p-score',
        content: String(game.playerScore),
        xPosition: CENTER_X - 30,
        yPosition: 0,
        width: SCORE_W,
        height: SCORE_H,
        isEventCapture: 0,
        paddingLength: 2,
      }),
      new TextContainerProperty({
        containerID: 4,
        containerName: 'ai-score',
        content: String(game.aiScore),
        xPosition: CENTER_X + 20,
        yPosition: 0,
        width: SCORE_W,
        height: SCORE_H,
        isEventCapture: 0,
        paddingLength: 2,
      }),
    ],
  }

  await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  pageSetUp = true
  currentPage = 'game'
}

// ---------------------------------------------------------------------------
// Text rendering
// ---------------------------------------------------------------------------

function renderGrid(): string {
  const ballCol = Math.round(game.ballX)
  const ballRow = Math.round(game.ballY)

  const playerTop = Math.round(game.playerY)
  const aiTop = Math.round(game.aiY)

  let text = ''

  for (let r = 0; r < ROWS; r++) {
    let row = ''
    for (let c = 0; c < COLS; c++) {
      if (c === ballCol && r === ballRow) {
        row += BALL
      } else if (c === PADDLE_COL_LEFT && r >= playerTop && r < playerTop + PADDLE_H) {
        row += PADDLE
      } else if (c === PADDLE_COL_RIGHT && r >= aiTop && r < aiTop + PADDLE_H) {
        row += PADDLE
      } else if (c === CENTER_COL) {
        row += CENTER
      } else {
        row += EMPTY
      }
    }
    text += (r < ROWS - 1) ? row + '\n' : row
  }

  return text
}

// ---------------------------------------------------------------------------
// Frame push
// ---------------------------------------------------------------------------

let pushInFlight = false
let lastPlayerScore = -1
let lastAiScore = -1

export async function pushFrame(): Promise<void> {
  if (!bridge || !pageSetUp) return
  if (pushInFlight) return
  pushInFlight = true
  try {
    // Transition from splash/gameover to game page
    if (currentPage !== 'game' && game.running) {
      const text = renderGrid()
      await setupGamePage(text)
      return
    }

    // Transition from game to game over page
    if (currentPage === 'game' && game.over) {
      await setupGameOverPage()
      return
    }

    // On splash/gameover page, update the info text
    if (currentPage === 'splash' || currentPage === 'gameover') {
      const text = currentPage === 'splash' ? splashText() : gameOverText()
      await bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 3,
          containerName: 'info',
          contentOffset: 0,
          contentLength: 2000,
          content: text,
        }),
      )
      return
    }

    // Game page – update grid (scores only when changed)
    const updates: Promise<unknown>[] = [
      bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 2,
          containerName: 'screen',
          contentOffset: 0,
          contentLength: 2000,
          content: renderGrid(),
        }),
      ),
    ]
    if (game.playerScore !== lastPlayerScore) {
      lastPlayerScore = game.playerScore
      updates.push(bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 3,
          containerName: 'p-score',
          contentOffset: 0,
          contentLength: 10,
          content: String(game.playerScore),
        }),
      ))
    }
    if (game.aiScore !== lastAiScore) {
      lastAiScore = game.aiScore
      updates.push(bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 4,
          containerName: 'ai-score',
          contentOffset: 0,
          contentLength: 10,
          content: String(game.aiScore),
        }),
      ))
    }
    await Promise.all(updates)
  } finally {
    pushInFlight = false
  }
}

export async function showSplash(): Promise<void> {
  await setupSplashPage()
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function initDisplay(): Promise<void> {
  await loadImages()
  await setupSplashPage()
  appendEventLog('Paddle: display initialized')
}

export async function showLoading(): Promise<void> {
  if (!bridge) return
  const config = {
    containerTotalNum: 1,
    textObject: [
      new TextContainerProperty({
        containerID: 1,
        containerName: 'loading',
        content: 'Paddle loading...',
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 0,
        paddingLength: 4,
      }),
    ],
  }
  if (!startupRendered) {
    await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(config))
    startupRendered = true
  } else {
    await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  }
}
