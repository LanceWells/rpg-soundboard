import { IncomingMessage, request as httpRequest, ServerResponse } from 'http'
import { createReadStream } from 'fs'
import { readFile, stat } from 'fs/promises'
import { extname, join, normalize, sep } from 'path'

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon'
}

/**
 * Serves the app's pages (the overlay route included) so OBS can load them.
 *
 * In development they come from the Vite dev server, which this forwards to. In the packaged app
 * they're the built files that the app window loads from disk. Either way OBS always uses this
 * server's address, so overlay URLs never change.
 */
export function servePages(req: IncomingMessage, res: ServerResponse) {
  const devServer = process.env['ELECTRON_RENDERER_URL']
  if (devServer) {
    forward(devServer, req, res)
  } else {
    serveBuilt(join(__dirname, '../renderer'), req, res).catch((err) => {
      console.error('Avatar server could not serve a page', err)
      res.writeHead(500).end()
    })
  }
}

function forward(target: string, req: IncomingMessage, res: ServerResponse) {
  const url = new URL(target)
  const upstream = httpRequest(
    {
      hostname: url.hostname,
      port: url.port,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: url.host }
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers)
      upstreamRes.pipe(res)
    }
  )
  upstream.on('error', () => res.writeHead(502).end())
  req.pipe(upstream)
}

async function serveBuilt(root: string, req: IncomingMessage, res: ServerResponse) {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
  const file = normalize(join(root, pathname))

  // A real file inside the build (scripts, styles, fonts, images)...
  if (file.startsWith(root + sep)) {
    const info = await stat(file).catch(() => null)
    if (info?.isFile()) {
      res.writeHead(200, {
        'Content-Type': contentTypes[extname(file).toLowerCase()] ?? 'application/octet-stream'
      })
      createReadStream(file).pipe(res)
      return
    }
  }

  // ...otherwise it's a route, such as /overlay/<id>, which the app's router handles. The built
  // page refers to its files relative to itself, which from /overlay/<id> would be the wrong
  // folder, so point it at the root.
  const html = await readFile(join(root, 'index.html'), 'utf-8')
  res.writeHead(200, { 'Content-Type': contentTypes['.html'] })
  res.end(html.replace('<head>', '<head><base href="/">'))
}
