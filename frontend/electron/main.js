const { app, BrowserWindow, dialog, session , shell, ipcMain, globalShortcut, protocol, net } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const { spawn, execSync } = require('child_process');
const kill = require('tree-kill');
const isDev = !app.isPackaged;

const openJDKPath = process.platform === 'darwin' ?
    isDev
        ? path.join(__dirname, 'java', 'jdk-25.0.2.jdk', 'Contents', 'Home', 'bin', 'java')
        : path.join(process.resourcesPath, 'jdk-25.0.2.jdk', 'Contents', 'Home', 'bin', 'java'):
    isDev
        ? path.join(__dirname, 'java', 'jdk-25.0.1', 'bin', 'java.exe')
        : path.join(process.resourcesPath, 'jdk-25.0.1', 'bin', 'java.exe');

const springBootJarPath = isDev
    ? path.join(__dirname, 'java', 'Toxread-0.29.jar')
    : path.join(process.resourcesPath, 'Toxread-0.29.jar');
const springBootPort = 8080;
const backendReadinessUrl = `http://127.0.0.1:${springBootPort}/actuator/health/readiness`;
const backendStartTimeoutMs = 3 * 60 * 1000;
let springBootProcess = null;
let backendExited = false;
let backendReady = false;
let isQuitting = false;
let splashWindow = null;
let mainWindow = null;

const http = require('http');
const portscanner = require('portscanner');

// The Angular build is served through a custom "app://" protocol instead of file://.
// Angular emits ES module scripts, which Chromium blocks on file:// (origin "null"),
// especially with the GrantFileProtocolExtraPrivileges fuse disabled.
// main.js lives in frontend/electron, the Angular build in frontend/dist/toxread-frontend
const APP_SCHEME = 'app';
const APP_HOST = 'toxread';
const frontendDistDir = path.join(__dirname, '..', 'dist', 'toxread-frontend', 'browser');

// Must run before the app is ready
protocol.registerSchemesAsPrivileged([{
    scheme: APP_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);

function registerAppProtocol() {
    protocol.handle(APP_SCHEME, (request) => {
        const { host, pathname } = new URL(request.url);
        if (host !== APP_HOST) return new Response('Not found', { status: 404 });

        const relativePath = decodeURIComponent(pathname).replace(/^\/+/, '') || 'index.html';
        const filePath = path.resolve(frontendDistDir, relativePath);

        // Block path traversal outside the Angular build folder
        if (filePath !== frontendDistDir && !filePath.startsWith(frontendDistDir + path.sep)) {
            return new Response('Forbidden', { status: 403 });
        }

        // Unknown paths (Angular client-side routes) fall back to index.html
        const target = fs.existsSync(filePath) && fs.statSync(filePath).isFile()
            ? filePath
            : path.join(frontendDistDir, 'index.html');
        return net.fetch(pathToFileURL(target).toString());
    });
}

// Handle Squirrel.Windows install/update/uninstall events before anything else.
// Squirrel launches the app with these arguments; we must do our work and quit.
function handleSquirrelEvent() {
    if (process.platform !== 'win32') return false;

    const squirrelEvent = process.argv[1];
    if (!squirrelEvent || !squirrelEvent.startsWith('--squirrel-')) return false;

    const updateDotExe = path.resolve(path.dirname(process.execPath), '..', 'Update.exe');
    const exeName = path.basename(process.execPath);

    // Run Update.exe and quit once it has finished (instead of a fixed timeout)
    const runUpdate = (args) => {
        try {
            const child = spawn(updateDotExe, args, { detached: true });
            child.on('close', () => app.quit());
            child.on('error', () => app.quit());
        } catch (error) {
            app.quit();
        }
    };

    switch (squirrelEvent) {
        case '--squirrel-install':
        case '--squirrel-updated':
            // Install desktop and start menu shortcuts
            runUpdate([`--createShortcut=${exeName}`]);
            return true;

        case '--squirrel-uninstall':
            // Remove desktop/start menu shortcuts
            runUpdate([`--removeShortcut=${exeName}`]);
            return true;

        case '--squirrel-obsolete':
            // Called on the outgoing version of the app before updating to the new one
            app.quit();
            return true;

        case '--squirrel-firstrun':
            // First launch after install: only show the message, do NOT start the
            // backend (a running java.exe locks resources\jdk-*\bin and makes a
            // re-run of Setup.exe fail with "The directory is not empty")
            app.whenReady().then(() => {
                dialog.showMessageBoxSync({
                    message: "ToxRead installed correctly. Application shortcut added to the desktop.",
                    type: "info",
                    title: "Information"
                });
                app.quit();
            });
            return true;
    }
    return false;
}

if (handleSquirrelEvent()) {
    // squirrel event handled, the app quits when Update.exe finishes
    return;
}

// Allow only one running instance (a second one would also clash on the backend port)
if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
}

app.on('second-instance', () => {
    if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
    }
});

process.on('uncaughtException', (error) => {
    console.error("Unexpected error: ", error);
});

let fatalErrorShown = false;
function showErrorAndQuit(message) {
    // Several handlers (error/exit/timeout) can fire for the same failure: report it once
    if (fatalErrorShown) return;
    fatalErrorShown = true;
    closeSplashWindow();
    dialog.showMessageBoxSync({ message, type: "error", title: "Error" });
    app.quit();
}

// Small frameless window shown while the backend is starting
function showSplashWindow() {
    splashWindow = new BrowserWindow({
        width: 420,
        height: 200,
        frame: false,
        resizable: false,
        movable: true,
        center: true,
        show: false,
        webPreferences: { contextIsolation: true, nodeIntegration: false }
    });
    const html = `<!doctype html><html><head><meta charset="utf-8">
        <style>
            html, body { margin: 0; height: 100%; font-family: "Segoe UI", sans-serif;
                         background: #ffffff; color: #333; user-select: none; }
            body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
            h1 { font-size: 20px; margin: 0; font-weight: 600; }
            p { margin: 0; font-size: 13px; color: #666; }
            .spinner { width: 32px; height: 32px; border: 3px solid #ddd; border-top-color: #2b6cb0;
                       border-radius: 50%; animation: spin 0.9s linear infinite; }
            @keyframes spin { to { transform: rotate(360deg); } }
        </style></head>
        <body><h1>ToxRead</h1><div class="spinner"></div><p>Starting, please wait&hellip;</p></body></html>`;
    splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    splashWindow.once('ready-to-show', () => splashWindow && splashWindow.show());
    splashWindow.on('closed', () => { splashWindow = null; });
}

function closeSplashWindow() {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.destroy();
    splashWindow = null;
}

// Poll the Spring Boot readiness probe until it answers 200 (UP).
// Rejects if the backend process dies or the timeout expires.
function waitForBackend(timeoutMs = backendStartTimeoutMs, intervalMs = 500) {
    const deadline = Date.now() + timeoutMs;
    return new Promise((resolve, reject) => {
        const retry = () => {
            if (Date.now() > deadline) {
                reject(new Error('timeout'));
            } else {
                setTimeout(attempt, intervalMs);
            }
        };
        const attempt = () => {
            if (backendExited) return reject(new Error('exited'));
            const req = http.get(backendReadinessUrl, (res) => {
                res.resume();
                if (res.statusCode === 200) {
                    resolve();
                } else {
                    retry();
                }
            });
            req.on('error', retry);
            req.setTimeout(2000, () => req.destroy());
        };
        attempt();
    });
}

async function startApplication() {
    const portStatus = await portscanner.checkPortStatus(springBootPort, '127.0.0.1');
    if (portStatus === "open") {
        console.log(`Port ${springBootPort} is already in use`);
        showErrorAndQuit("The tool cannot be run. A process is running on port " + springBootPort + ". Please stop it before executing ToxRead.");
        return;
    }

    showSplashWindow();
    startSpringBootProcess();

    try {
        await waitForBackend();
    } catch (error) {
        if (error.message === 'timeout') {
            showErrorAndQuit("The ToxRead backend did not start in time. Please check the application logs.");
        }
        // 'exited': the backend exit/error handlers already informed the user
        return;
    }

    backendReady = true;
    console.log('Backend is ready, opening main window');
    createWindow();
}

function startSpringBootProcess() {
    console.log(`Starting backend with bundled JDK: ${openJDKPath}`);
    springBootProcess = spawn(openJDKPath, ['-jar', springBootJarPath]);

    springBootProcess.on('error', (error) => {
        backendExited = true;
        console.error('Could not start the backend process:', error);
        if (!isQuitting) showErrorAndQuit("Could not start the ToxRead backend: " + error.message);
    });

    springBootProcess.on('exit', function (code) {
        backendExited = true;
        // Exits caused by our own shutdown (taskkill/SIGTERM) are not errors
        if (isQuitting) return;
        showErrorAndQuit(code === 0
            ? "The ToxRead backend stopped unexpectedly."
            : "Fatal error. Please check the application logs.");
    });

    springBootProcess.stdout.on('data', (data) => {
        console.log(`[SpringBoot stdout]: ${data}`);

        if(data.includes("FATAL")){
            let msg = (data+"").split("-").pop();
            dialog.showMessageBoxSync({
                message: "Fatal error: " + msg,
                type: "error",
                title: "Error"
            });
        }
    });

    springBootProcess.stderr.on('data', (data) => {
        console.error(`[SpringBoot stderr]: ${data}`);
    });

    springBootProcess.on('close', (code) => {
        console.log(`Spring Boot backend exited with code ${code}`);
    });

}

function createWindow() {
    mainWindow = new BrowserWindow({
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            enableRemoteModule: false,
            nodeIntegration: true
        }
    });

    mainWindow.removeMenu();

    // Show the main window only once rendered, then drop the splash screen
    mainWindow.once('ready-to-show', () => {
        mainWindow.maximize();
        mainWindow.show();
        closeSplashWindow();
    });

    mainWindow.loadURL(`${APP_SCHEME}://${APP_HOST}/index.html`);

    mainWindow.on('close', function(event){

        event.preventDefault();

        const result = dialog.showMessageBoxSync(mainWindow,{
            message: "You are exiting, all the input provided will be lost. Please save the input and the results entered.",
            type: "info",
            title: "Attention",
            defaultId: 0,
            cancelId: 1,
            buttons: ["Exit", "Cancel"],
            noLink: true
        });

        if(result === 0) {
            mainWindow.destroy();
        }
    })

    mainWindow.on('closed', function () {
        mainWindow = null
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });
}


app.whenReady().then(() => {
    registerAppProtocol();
    startApplication();  // Start Spring Boot, wait until ready, then open the UI

    if (process.platform === 'darwin') {
        session.defaultSession.on('will-download', (event, item) => {

            const fileName = item.getFilename();
            const savePath = path.join(app.getPath('downloads'), fileName);

            item.setSavePath(savePath);

            dialog.showMessageBoxSync({
                message: "File " + fileName +" downloaded in folder " + savePath,
                type: "info",
                title: "Download"
            });

        });
    }
});

app.on('activate', () => {
    if (backendReady && BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('browser-window-focus', function () {
    globalShortcut.register("CommandOrControl+R", () => {
        // does not do anything
    });
    globalShortcut.register("CommandOrControl+Shift+R", () => {
        // does not do anything
    });
    globalShortcut.register("F5", () => {
        // does not do anything
    });
});

app.on('browser-window-blur', function () {
    globalShortcut.unregister('CommandOrControl+R');
    globalShortcut.unregister('CommandOrControl+Shift+R');
    globalShortcut.unregister('F5');
});

app.on('before-quit', (event) => {
    isQuitting = true;
    if (springBootProcess && !backendExited) {
        console.log("Killing Spring Boot process...");
        if(process.platform === 'win32') {
            // Synchronous: java.exe must be gone before Electron exits, otherwise it
            // keeps the JDK files locked and breaks a reinstall/update started right after
            try {
                execSync("taskkill /pid " + springBootProcess.pid + " /T /F", { stdio: 'ignore', windowsHide: true });
            } catch (e) {
                console.error("Error killing process:", e.message);
            }
        }
        else {
            kill(springBootProcess.pid, 'SIGTERM', (err) => {
                if (err)
                    console.error("Error killing process:", err);
                app.exit();
            });
        }
    }
});

ipcMain.on('message', (event, message) => {
    console.log("Message from Renderer:", message);
});
