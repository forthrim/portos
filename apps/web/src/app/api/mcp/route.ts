import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserFromToken, runWithUser } from "@/lib/auth";
import { makeMcpServer } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function authenticate(req: NextRequest): Promise<string | NextResponse> {
  // Authorization: Bearer <jwt>  OR  cookie portos_token (browsers using same origin)
  const authHeader = req.headers.get("authorization");
  let token: string | null = null;
  if (authHeader?.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  } else {
    token = req.cookies.get("portos_token")?.value ?? null;
  }
  if (!token) {
    return NextResponse.json(
      { error: "Authentication required (Authorization: Bearer <jwt> or portos_token cookie)" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    );
  }
  try {
    return await getCurrentUserFromToken(token);
  } catch {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }
}

async function handle(req: NextRequest): Promise<Response> {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;

  return runWithUser(auth, async () => {
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    const server = makeMcpServer();
    await server.connect(transport);
    return transport.handleRequest(req);
  });
}

export async function POST(req: NextRequest) {
  return handle(req);
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function DELETE(req: NextRequest) {
  return handle(req);
}
