import { app, shell, BrowserWindow, protocol, session } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { AudProtocolPrefix } from '../apis/audProtocol/aud'
import { serveFile } from '../apis/audProtocol/serveFile'
import { SettingsConfig } from '../apis/settings/config'
import { registerAllIpcHandlers } from './ipc'
import { AvatarServerOrigin, startAvatarServer } from './avatarServer'

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      // The window measures the mic for the OBS character overlays, which has to keep working
      // while the app is minimised or behind OBS. Chromium otherwise slows timers right down in
      // background windows.
      backgroundThrottling: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'aud',
    privileges: { stream: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true }
  }
])

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  // installExtension(REACT_DEVELOPER_TOOLS)
  //   .then((ext) => console.log(`Added extension ${ext.name}`))
  //   .catch((err) => `Error loading extension: ${err}`)
  // Electron.Extensions
  // Extensions.loadExtension()
  // C:\Users\lance\AppData\Local\Google\Chrome\User Data\Default\Extensions\fmkadmapgofadopljbjfkapdkoienihi
  // C:\Users\lance\%LOCALAPPDATA%\Google\Chrome\User Data\Default\Extensions\fmkadmapgofadopljbjfkapdkoienihi\6.1.2_0

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Grant media permission so `navigator.mediaDevices.enumerateDevices()` returns real device
  // labels (they stay blank until permission is granted at least once) - needed for the output
  // device pickers in Settings. Safe to blanket-grant: this app never loads remote/arbitrary
  // content in this window (external links are redirected to the OS browser above).
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media')
  })
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === 'media')

  // Set a Content-Security-Policy on every response. This is done here (rather than
  // via a <meta> tag in index.html) because dev needs to allow the Vite dev server's
  // HMR websocket/eval, while the packaged build should be locked down to 'self'.
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    // DevTools' own UI is served from the devtools:// scheme but shares this same default
    // session, so without this guard our CSP gets slapped onto its internal resources too and
    // silently breaks it (it never finishes opening - no window, no error, nothing to toggle).
    if (details.url.startsWith('devtools://')) {
      callback({ responseHeaders: details.responseHeaders })
      return
    }

    // connect-src needs `data:` because sound-effect previews are fetched/decoded as
    // `data:audio/...;base64,...` URLs (see SoundsAudioAPI.Preview) rather than served through the
    // `aud://` protocol - `aud://` is registered with `bypassCSP: true`, so it never needed this,
    // but plain `data:` URLs still go through the normal fetch/CSP pipeline.
    // The characters page shows images from, and listens to, the avatar server.
    const avatarServer = AvatarServerOrigin
    const csp = is.dev
      ? `default-src 'self' http://localhost:* ws://localhost:*; script-src 'self' 'unsafe-eval' 'unsafe-inline' http://localhost:*; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: ${avatarServer}; connect-src 'self' data: http://localhost:* ws://localhost:* ${avatarServer}`
      : `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: ${avatarServer}; connect-src 'self' data: ${avatarServer}`

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp]
      }
    })
  })

  // Add a protocol to access local files on the host machine.
  protocol.handle('aud', (request) => {
    const filePath = request.url.slice(`${AudProtocolPrefix}://`.length)
    // The renderer's copy of SettingsConfig is a separate instance backed by the same file (it
    // updates in response to changes made via the Settings page), so re-read from disk here
    // rather than trusting this instance's cache, which would otherwise go stale until restart.
    const configFilePath = SettingsConfig.reloadFromDisk().audioStorageFolder
    const pathWithDir = join(configFilePath, filePath)

    return serveFile(pathWithDir, request.headers.get('range'))
  })

  registerAllIpcHandlers()
  startAvatarServer()

  createWindow()

  // const reactDevToolsPath = path.join(
  //   os.homedir(),
  //   `AppData\\Local\\Google\\Chrome\\User Data\\Default\\Extensions\\fmkadmapgofadopljbjfkapdkoienihi\\7.0.0_0`
  // )

  // const ext = await session.defaultSession.extensions.loadExtension(reactDevToolsPath)
  // console.log(ext.id)

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app"s specific main process
// code. You can also put them in separate files and require them here.
