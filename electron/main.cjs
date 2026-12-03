// Buxgalter.AI kompyuter ilovasi (Electron).
// Tayyor sahifa dist/ papkasidan ochiladi, internet talab qilinmaydi.
// Ma'lumotlar foydalanuvchi profilida (userData) saqlanadi.

const { app, BrowserWindow, Menu, shell } = require('electron')
const path = require('node:path')

const DEV_URL = process.env.BUX_DEV_URL // masalan: http://localhost:5173 (faqat ishlab chiqish uchun)

if (!app.requestSingleInstanceLock()) {
  app.quit()
}

let win = null

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Buxgalter.AI',
    backgroundColor: '#f4f6fa',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  win.once('ready-to-show', () => win.show())

  if (DEV_URL) win.loadURL(DEV_URL)
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))

  // Tashqi havolalar tizim brauzerida ochiladi; ilova oynasi boshqa saytga o'tmaydi.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    const allowed = url.startsWith('file://') || (DEV_URL && url.startsWith(DEV_URL))
    if (!allowed) event.preventDefault()
  })
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore()
    win.focus()
  }
})

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
