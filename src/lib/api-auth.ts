import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

type ApiAuthResult =
  | { ok: true; userId: string; keyId: string }
  | { ok: false; response: NextResponse };

export async function authenticateApiKey(
  request: NextRequest,
  requiredScope: "read" | "write",
): Promise<ApiAuthResult> {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer (cc_live_[a-f0-9]{64})$/);

  if (!match) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "A valid API key is required." } },
        { status: 401 },
      ),
    };
  }

  const keyHash = createHash("sha256").update(match[1]).digest("hex");

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    select: {
      id: true,
      userId: true,
      scopes: true,
      expiresAt: true,
      revokedAt: true,
    },
  });

  if (
    !apiKey ||
    apiKey.revokedAt ||
    (apiKey.expiresAt && apiKey.expiresAt <= new Date())
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "The API key is invalid, expired, or revoked." } },
        { status: 401 },
      ),
    };
  }

  if (!apiKey.scopes.includes(requiredScope)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "FORBIDDEN", message: "This API key does not have the required scope." } },
        { status: 403 },
      ),
    };
  }

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  return { ok: true, userId: apiKey.userId, keyId: apiKey.id };
}
