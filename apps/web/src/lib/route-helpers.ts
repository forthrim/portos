import { NextResponse } from "next/server";
import { HttpError } from "@/lib/errors";

/**
 * Wrap a Route Handler body so that `HttpError` thrown by services becomes the
 * appropriate NextResponse, and unknown errors become 500.
 */
export async function handle<T>(fn: () => Promise<T>): Promise<NextResponse> {
  try {
    const value = await fn();
    if (value === undefined || value === null) {
      return new NextResponse(null, { status: 204 });
    }
    return NextResponse.json(value);
  } catch (err) {
    if (err instanceof HttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
