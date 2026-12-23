import { createHash, randomBytes } from "node:crypto";

const TOKEN_EXPIRY_DAYS = 30;

export function generateBookingManagementToken() {
  const token = randomBytes(32).toString("base64url");

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  const expiresAt = new Date(
    Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000
  );

  return {
    token,
    tokenHash,
    expiresAt,
  };
}

export function hashBookingManagementToken(token: string) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}