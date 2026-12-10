// server/http/next.ts

/**
 * Lo poco que usaban de Next.js las rutas de la API (server/http/api), ahora servidas por el propio servidor
 * (server/http/ApiServer.ts): `NextRequest` con `nextUrl` y `NextResponse` con `json`. Son una petición y una respuesta
 * estándar (Fetch API).
 */
export class NextRequest extends Request {
    readonly nextUrl: URL;

    constructor(input: string | URL | Request, init?: RequestInit) {
        super(input, init);
        this.nextUrl = new URL(this.url);
    }
}

export class NextResponse<Body = unknown> extends Response {
    /** Solo para el tipo de la respuesta, como en Next.js. */
    declare readonly __body?: Body;

    static override json<Body>(body: Body, init?: ResponseInit): NextResponse<Body> {
        return Response.json(body, init) as NextResponse<Body>;
    }

    static override redirect(url: string | URL, status = 307): NextResponse {
        return Response.redirect(url, status) as NextResponse;
    }
}
