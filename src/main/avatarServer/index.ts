import { createServer, IncomingMessage, ServerResponse } from 'http'
import { createReadStream } from 'fs'
import { stat } from 'fs/promises'
import { extname } from 'path'
import { AvatarImageTypes, avatarsApi, characterImagePath } from '../../apis/avatars/api'
import type { AvatarSlot, Character } from '../../apis/avatars/types'
import { servePages } from './pages'

/**
 * A small local server that lets OBS Browser Sources show the app's characters.
 *
 * OBS loads each overlay in its own browser, which can't see the app's window, IPC or store. So
 * this serves the overlay pages, each character's details and images, and a stream of events: the
 * app window measures the mic and reports talking over IPC, and this passes it on, along with a
 * shared blink so every character blinks together.
 *
 * Listens on 127.0.0.1 only, so nothing outside this machine can reach it. It runs inside the main
 * process, so it stops when the app does.
 */

/**
 * 7777, unless the `RPG_SOUNDBOARD_AVATAR_PORT` environment variable says otherwise: for when
 * something else already uses 7777, or to run a second copy of the app side by side (e.g. testing).
 */
export const AvatarServerPort = Number(process.env['RPG_SOUNDBOARD_AVATAR_PORT']) || 7777
export const AvatarServerOrigin = `http://127.0.0.1:${AvatarServerPort}`

/**
 * Blinks come at random intervals in this range, like a person's, rather than on a fixed beat.
 */
const blinkGapMs = { min: 2000, max: 6000 }
/**
 * How often a blink is a quick double blink.
 */
const doubleBlinkChance = 0.2
/**
 * The gap between the two blinks of a double blink. Each blink lasts 150ms on the overlay.
 */
const doubleBlinkGapMs = 300

/**
 * Sends a blink, then schedules the next one after a random gap.
 */
function blinkForever() {
  broadcast('blink', null)
  if (Math.random() < doubleBlinkChance) {
    setTimeout(() => broadcast('blink', null), doubleBlinkGapMs)
  }
  const gap = blinkGapMs.min + Math.random() * (blinkGapMs.max - blinkGapMs.min)
  setTimeout(blinkForever, gap)
}
const clients = new Set<ServerResponse>()
let isTalking = false

/**
 * A character as an overlay needs it: its images as URLs on this server.
 */
export type OverlayCharacter = {
  id: string
  name: string
  images: Partial<Record<AvatarSlot, string>>
}

function toOverlayCharacter(character: Character): OverlayCharacter {
  const images: Partial<Record<AvatarSlot, string>> = {}
  for (const [slot, file] of Object.entries(character.images)) {
    images[slot as AvatarSlot] = `/avatar-images/${character.id}/${file}`
  }
  return { id: character.id, name: character.name, images }
}

function send(res: ServerResponse, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

function broadcast(event: string, data: unknown) {
  for (const res of clients) {
    send(res, event, data)
  }
}

/**
 * Updates the talking state, telling every overlay if it changed.
 */
export function setTalking(talking: boolean) {
  if (talking !== isTalking) {
    isTalking = talking
    broadcast('talking', isTalking)
  }
}

/**
 * Tells every overlay that a character changed (renamed, new image, deleted), so it reloads.
 */
export function notifyCharactersChanged() {
  broadcast('characters', null)
}

// The app window (a different origin) also reads the events and images.
const corsHeaders = { 'Access-Control-Allow-Origin': '*' }

function serveEvents(req: IncomingMessage, res: ServerResponse) {
  res.writeHead(200, {
    ...corsHeaders,
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  })
  clients.add(res)
  send(res, 'talking', isTalking)
  req.on('close', () => clients.delete(res))
}

function serveCharacter(id: string, res: ServerResponse) {
  const character = avatarsApi.GetAll().characters.find((c) => c.id === id)
  if (!character) {
    res.writeHead(404, corsHeaders).end()
    return
  }
  res.writeHead(200, {
    ...corsHeaders,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  })
  res.end(JSON.stringify(toOverlayCharacter(character)))
}

async function serveImage(id: string, file: string, res: ServerResponse) {
  const filePath = characterImagePath(id, file)
  const info = filePath === null ? null : await stat(filePath).catch(() => null)
  if (!filePath || !info?.isFile()) {
    res.writeHead(404, corsHeaders).end()
    return
  }
  res.writeHead(200, {
    ...corsHeaders,
    'Content-Type': AvatarImageTypes[extname(filePath).toLowerCase()],
    'Content-Length': info.size,
    // Every upload gets a new file name, so a file never changes once made.
    'Cache-Control': 'public, max-age=31536000, immutable'
  })
  createReadStream(filePath).pipe(res)
}

/**
 * Starts the server and the shared blink timer.
 */
export function startAvatarServer() {
  const server = createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', AvatarServerOrigin).pathname
    const [, first, second, third] = pathname.split('/')

    if (pathname === '/events') {
      serveEvents(req, res)
    } else if (first === 'api' && second === 'characters' && third) {
      serveCharacter(third, res)
    } else if (first === 'avatar-images' && second && third) {
      serveImage(second, third, res).catch(() => res.writeHead(500).end())
    } else {
      servePages(req, res)
    }
  })

  server.on('error', (err) => console.error('Avatar server failed', err))
  server.listen(AvatarServerPort, '127.0.0.1')

  setTimeout(blinkForever, blinkGapMs.min)
}
