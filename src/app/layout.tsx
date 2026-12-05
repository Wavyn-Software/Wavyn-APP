// src/app/layout.tsx

"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { Geist, Geist_Mono } from "next/font/google";

import "@/styles/main.scss";

import AppReloadListener from "@/components/Layout/AppReloadListener";
import { ToastProvider } from "@/core/toast/ToastContext";
import PlatformDisconnectListener from "@/components/Layout/PlatformDisconnectListener";
import AppTooltip from "@/components/Layout/AppTooltip";
import PagePresence from "@/components/Layout/PagePresence";
import AlertProvider from "@/core/alerts/AlertProvider";
import SocketProvider from "@/core/socket/SocketProvider";

import getMetadata from "@/lib/getMetadata";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"]
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"]
});

export default function RootLayout({
    children
}: Readonly<{
    children: React.ReactNode;
}>) {
    const pathname = usePathname();

    useEffect(() => {
        const appMetadata = getMetadata(pathname);

        document.title = appMetadata.title;

        let description = document.querySelector('meta[name="description"]');

        if (!description) {
            description = document.createElement("meta");

            description.setAttribute("name", "description");

            document.head.appendChild(description);
        }

        description.setAttribute("content", appMetadata.description);
    }, [pathname]);

    return (
        <html
            lang="es"
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body className="min-h-full flex flex-col">
                <AppReloadListener />
                {/* Para que el launcher no abra otra ventana si ya hay una abierta. */}
                <PagePresence />
                {/* Sustituye los title nativos de toda la aplicación. */}
                <AppTooltip />

                <AlertProvider>
                    <SocketProvider>
                        <ToastProvider>
                            <PlatformDisconnectListener />
                            {children}
                        </ToastProvider>
                    </SocketProvider>
                </AlertProvider>
            </body>
        </html>
    );
}
