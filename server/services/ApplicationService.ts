// server/services/ApplicationService.ts

import ModuleManager from "@/server/core/ModuleManager";

import ApplicationEventBus from "@/server/events/ApplicationEventBus";
import UpdateService from "@/server/services/UpdateService";
import { ApplicationState } from "@/shared/models/ApplicationStatus";

class ApplicationService {
    private state: ApplicationState = "stopped";

    private restarting = false;

    private shutdownRequested = false;

    getState(): ApplicationState {
        return this.state;
    }

    private setState(state: ApplicationState) {
        if (this.state === state) {
            return;
        }

        this.state = state;

        ApplicationEventBus.publishStatusChanged();
    }

    async initialize() {
        if (this.state === "running" || this.state === "starting") {
            return;
        }

        this.shutdownRequested = false;

        this.setState("starting");

        try {
            await ModuleManager.initialize();

            this.setState("running");

            console.log("✅ Aplicación iniciada.");
        } catch (error) {
            this.setState("stopped");

            throw error;
        }
    }

    async shutdown() {
        if (this.state === "stopping" || this.state === "stopped") {
            return;
        }

        this.shutdownRequested = true;

        this.setState("stopping");

        try {
            await ModuleManager.shutdown();

            this.setState("stopped");

            console.log("🛑 Aplicación detenida.");
        } catch (error) {
            this.setState("stopped");

            throw error;
        }
    }

    async restart() {
        if (this.restarting) {
            return;
        }

        this.restarting = true;

        this.setState("restarting");

        try {
            console.log("🔄 Reiniciando aplicación...");

            await ModuleManager.shutdown();

            await ModuleManager.initialize();

            this.setState("running");

            console.log("✅ Aplicación reiniciada.");
        } catch (error) {
            this.setState("stopped");

            throw error;
        } finally {
            this.restarting = false;
        }
    }

    async update() {
        if (this.state === "updating") {
            return;
        }

        this.setState("updating");

        try {
            console.log("🔄 Iniciando actualización...");

            return await UpdateService.start();
        } catch (error) {
            this.setState("running");
            throw error;
        }
    }

    async installUpdate() {
        const installerPath = UpdateService.getInstallerPath();

        if (!installerPath) {
            throw new Error("No hay ningún instalador preparado.");
        }

        UpdateService.markInstalling();

        return {
            installerPath
        };
    }

    getUpdateStatus() {
        return UpdateService.getState();
    }

    getUpdateInstallerPath() {
        return UpdateService.getInstallerPath();
    }

    markUpdateInstalling() {
        UpdateService.markInstalling();
    }

    isRestarting(): boolean {
        return this.restarting;
    }

    isShutdownRequested(): boolean {
        return this.shutdownRequested;
    }
}

export default new ApplicationService();
