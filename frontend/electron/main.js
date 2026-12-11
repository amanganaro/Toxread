const { app, BrowserWindow, dialog, session , shell, ipcMain, globalShortcut } = require("electron");
const path = require("path");
const { spawn, exec } = require('child_process');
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
    ? path.join(__dirname, 'java', 'Toxread-0.26.jar')
    : path.join(process.resourcesPath, 'Toxread-0.26.jar');
const springBootPort = 8080;
let springBootProcess = null;

const fs = require('fs');

const portscanner = require('portscanner');
const homeDir = process.env.LOCALAPPDATA || (process.platform === 'darwin' ? process.env.HOME + '/Library/Preferences' : process.env.HOME + "/.local/share")

let mainWindow = null;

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
            // First launch after install: clean up and let the app start normally
            return false;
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

async function startSpringBootApp() {

    const isPortFree = await portscanner.checkPortStatus(springBootPort);

    if (isPortFree === "open") {
        console.log(`Port ${springBootPort} is already in use`);

        dialog.showMessageBoxSync({
            message: "The tool cannot be run. A process is running on port " + springBootPort + ". Please stop it before executing ToxRead.",
            type: "error",
            title: "Error"
        });
        app.quit();

    }
    else {
        startSpringBootProcess();
    }
}

function startSpringBootProcess() {
    if (process.platform === 'win32') {
        console.log('Windows using open jdk');
        springBootProcess = spawn(openJDKPath, ['-jar', springBootJarPath]);
    }
    else {
        console.log('macOS/Linux: using bundled JDK path');
        springBootProcess = spawn(openJDKPath, ['-jar', springBootJarPath]);
    }

    springBootProcess.on('exit', function (code) {
        if(code !== 0) {
            dialog.showMessageBoxSync({
                message: "Fatal error. Please check the application logs.",
                type: "error",
                title: "Error"
            });
            app.quit();
            return true;
        }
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

    mainWindow.maximize();
    mainWindow.removeMenu();

    // main.js lives in frontend/electron, the Angular build in frontend/dist/toxread-frontend
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'toxread-frontend', 'browser', 'index.html'));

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
    startSpringBootApp().then(r => createWindow());  // Start Spring Boot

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
    if (BrowserWindow.getAllWindows().length === 0) {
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
    if (springBootProcess) {
        console.log("Killing Spring Boot process...");
        console.log(springBootProcess.pid);
        if(process.platform === 'win32') {

            exec("taskkill /pid "+ springBootProcess.pid +" /T /F")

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
