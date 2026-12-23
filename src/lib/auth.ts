
import { currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

export async function getOrCreateDbUser() {
  const clerkUser = await currentUser();

  if (!clerkUser) {
    return null;
  }

  const email = clerkUser.primaryEmailAddress?.emailAddress;

  if (!email) {
    throw new Error("Your Clerk account needs a primary email address.");
  }

  const name =
    [clerkUser.firstName, clerkUser.lastName]
      .filter(Boolean)
      .join(" ") || null;

  const baseUsername = (
    clerkUser.username || email.split("@")[0] || "user"
  )
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "user";

  const username = clerkUser.username
    ? baseUsername
    : `${baseUsername}-${clerkUser.id.slice(-6).toLowerCase()}`;

  return prisma.user.upsert({
    where: {
      clerkUserId: clerkUser.id,
    },
    update: {
      name,
      email,
      image: clerkUser.imageUrl,
    },
    create: {
      clerkUserId: clerkUser.id,
      username,
      name,
      email,
      image: clerkUser.imageUrl,
    },
  });
}
