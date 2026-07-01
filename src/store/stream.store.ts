import { create } from "zustand";

interface StreamState {
    connected: boolean;

    setConnected(state: boolean): void;
}

export const useStreamStore = create<StreamState>(set => ({
    connected: false,

    setConnected(state) {
        set({
            connected: state
        });
    }
}));
