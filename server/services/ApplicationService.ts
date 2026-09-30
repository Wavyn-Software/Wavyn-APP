// server/services/ApplicationService.ts

import ModuleManager from "@/server/core/ModuleManager";
import ApplicationEventBus from "@/server/events/ApplicationEventBus";

export type ApplicationState = "starting" | "running" | "restarting" | "stopping" | "stopped" | "updating";

class ApplicationService {
    private state: ApplicationState = "stopped";

    private restarting = false;

    private updating = false;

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
        if (this.restarting || this.updating) {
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
        if (this.updating || this.restarting || this.state === "stopping" || this.state === "stopped") {
            return;
        }

        this.updating = true;

        this.setState("updating");

        try {
            console.log("🔄 Preparando aplicación para actualizar...");

            await ModuleManager.shutdown();

            console.log("✅ Aplicación preparada para actualizar.");

            // La descarga/instalación la gestionará UpdateService.
        } catch (error) {
            this.setState("stopped");

            this.updating = false;

            throw error;
        }
    }

    isRestarting(): boolean {
        return this.restarting;
    }

    isUpdating(): boolean {
        return this.updating;
    }

    isShutdownRequested(): boolean {
        return this.shutdownRequested;
    }
}

export default new ApplicationService();
