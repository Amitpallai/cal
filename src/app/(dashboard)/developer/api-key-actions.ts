"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(["read", "write"])).min(1).max(2),
});

function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export async function getApiKeys() {
  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const keys = await prisma.apiKey.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true as const, keys };
  } catch (error) {
    console.error("getApiKeys error:", error);
    return { success: false as const, error: "Could not load API keys." };
  }
}

export async function createApiKey(input: unknown) {
  try {
    const parsed = createSchema.safeParse(input);

    if (!parsed.success) {
      return { success: false as const, error: "Invalid API key details." };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const secret = `cc_live_${randomBytes(32).toString("hex")}`;
    const keyPrefix = secret.slice(0, 16);

    const apiKey = await prisma.apiKey.create({
      data: {
        name: parsed.data.name,
        keyPrefix,
        keyHash: hashApiKey(secret),
        scopes: parsed.data.scopes,
        userId: user.id,
      },
      select: { id: true },
    });

    revalidatePath("/developer");

    return {
      success: true as const,
      key: secret,
      id: apiKey.id,
    };
  } catch (error) {
    console.error("createApiKey error:", error);
    return { success: false as const, error: "Could not create API key." };
  }
}

export async function revokeApiKey(id: string) {
  try {
    if (!id || id.length > 100) {
      return { success: false as const, error: "Invalid API key." };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const result = await prisma.apiKey.updateMany({
      where: {
        id,
        userId: user.id,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    if (result.count === 0) {
      return { success: false as const, error: "API key not found or already revoked." };
    }

    revalidatePath("/developer");

    return { success: true as const };
  } catch (error) {
    console.error("revokeApiKey error:", error);
    return { success: false as const, error: "Could not revoke API key." };
  }
}
