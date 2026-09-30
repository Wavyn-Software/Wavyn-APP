import type { PropsWithChildren } from "react";

export default function Overlay({ children }: Readonly<PropsWithChildren<{}>>) {
    return (
        <div
            style={{
                width: "100vw",

                height: "100vh",

                overflow: "hidden",

                position: "relative"
            }}
        >
            {children}
        </div>
    );
}
