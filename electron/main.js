"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// electron/main.ts
var import_node_child_process = require("node:child_process");
var import_node_path = __toESM(require("node:path"));
var import_node_fs = __toESM(require("node:fs"));
var import_electron = require("electron");
var import_node_net = __toESM(require("node:net"));
var tray = null;
var backendProcess = null;
function startBackend() {
  if (backendProcess) return;
  const isPortOpen = (host, port, timeout = 200) => {
    return new Promise((resolve) => {
      const socket = new import_node_net.default.Socket();
      let resolved = false;
      socket.setTimeout(timeout);
      socket.once("connect", () => {
        resolved = true;
        socket.destroy();
        resolve(true);
      });
      socket.once("timeout", () => {
        if (!resolved) {
          resolved = true;
          socket.destroy();
          resolve(false);
        }
      });
      socket.once("error", () => {
        if (!resolved) {
          resolved = true;
          socket.destroy();
          resolve(false);
        }
      });
      socket.connect(port, host);
    });
  };
  isPortOpen("127.0.0.1", 5182).then((open) => {
    if (open) {
      console.log("Command Server already listening on 127.0.0.1:5182 \u2014 skipping backend spawn");
      return;
    }
    try {
      backendProcess = (0, import_node_child_process.spawn)("npx", ["tsx", "server/bootstrap-electron.ts"], {
        cwd: import_node_path.default.resolve(__dirname, ".."),
        stdio: "inherit",
        shell: false
      });
    } catch (err) {
      backendProcess = (0, import_node_child_process.spawn)("npx", ["tsx", "server/bootstrap-electron.ts"], {
        cwd: import_node_path.default.resolve(__dirname, ".."),
        stdio: "inherit",
        shell: true
      });
    }
  }).catch(() => {
    backendProcess = (0, import_node_child_process.spawn)("npx", ["tsx", "server/bootstrap-electron.ts"], {
      cwd: import_node_path.default.resolve(__dirname, ".."),
      stdio: "inherit",
      shell: true
    });
    backendProcess.on("exit", () => {
      backendProcess = null;
    });
  });
}
function stopBackend() {
  if (!backendProcess) return;
  backendProcess.kill();
  backendProcess = null;
}
import_electron.app.whenReady().then(() => {
  try {
    const iconPath = import_node_path.default.join(__dirname, "icon.png");
    if (import_node_fs.default.existsSync(iconPath)) {
      tray = new import_electron.Tray(iconPath);
      const contextMenu = import_electron.Menu.buildFromTemplate([
        { label: "Start Backend", click: startBackend },
        { label: "Stop Backend", click: stopBackend },
        { label: "Quit", click: () => import_electron.app.quit() }
      ]);
      tray.setToolTip("Streaming backend");
      tray.setContextMenu(contextMenu);
    } else {
      console.warn("Tray icon not found at", iconPath, "- continuing without tray");
    }
    startBackend();
  } catch (err) {
    console.error("Error in app.whenReady handler:", err);
  }
});
import_electron.app.on("window-all-closed", () => {
});
