import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, jsonError, jsonOk, rateLimit } from "@/lib/api";

const forgotSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8),
});

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    rateLimit(`forgot:${ip}`, 10, 60_000);
    const body = await req.json();
    const { email } = forgotSchema.parse(body);

    const user = await prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
    });

    // Always return success to avoid email enumeration
    if (!user) {
      return jsonOk({ ok: true, message: "If the account exists, a reset link was issued." });
    }

    const token = randomBytes(32).toString("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetTokenHash: hashToken(token),
        resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const resetUrl = `${process.env.AUTH_URL || "http://localhost:3000"}/reset-password?token=${token}`;
    // MVP: no email provider — log for demo/dev
    console.info("[BuildTrack] Password reset link:", resetUrl);

    return jsonOk({
      ok: true,
      message: "If the account exists, a reset link was issued.",
      ...(process.env.NODE_ENV !== "production" ? { devResetUrl: resetUrl } : {}),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonError(new ApiError(422, error.issues[0]?.message || "Validation error"));
    }
    return jsonError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const data = resetSchema.parse(body);
    const tokenHash = hashToken(data.token);

    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
        deletedAt: null,
      },
    });
    if (!user) throw new ApiError(400, "Invalid or expired reset token");

    const passwordHash = await bcrypt.hash(data.password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    return jsonOk({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonError(new ApiError(422, error.issues[0]?.message || "Validation error"));
    }
    return jsonError(error);
  }
}
