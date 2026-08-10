import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, jsonError, jsonOk, rateLimit } from "@/lib/api";

const signupSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  organizationName: z.string().min(2),
});

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40) +
    "-" +
    randomBytes(3).toString("hex")
  );
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    rateLimit(`signup:${ip}`, 10, 60_000);

    const body = await req.json();
    const data = signupSchema.parse(body);

    const email = data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new ApiError(409, "Email already registered");

    const passwordHash = await bcrypt.hash(data.password, 12);
    const slug = slugify(data.organizationName);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          name: data.name,
          passwordHash,
        },
      });
      const organization = await tx.organization.create({
        data: {
          name: data.organizationName,
          slug,
          members: {
            create: {
              userId: user.id,
              role: "ORG_OWNER",
            },
          },
        },
      });
      return { user: { id: user.id, email: user.email, name: user.name }, organization };
    });

    return jsonOk(result, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonError(new ApiError(422, error.issues[0]?.message || "Validation error"));
    }
    return jsonError(error);
  }
}
