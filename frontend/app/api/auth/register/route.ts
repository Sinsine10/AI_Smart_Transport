import { NextResponse } from "next/server";
import { getDb, save } from "@/lib/server/store";
import { hashPassword, publicUser, signToken } from "@/lib/server/auth";
import { randomUUID } from "crypto";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { name, email, phone, password } = await req.json();
    if (!name || !email || !password || password.length < 6) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const db = getDb();
    if (db.users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return NextResponse.json({ error: "Email already registered" }, { status: 400 });
    }

    const user = {
      id: randomUUID(),
      name,
      email,
      phone: phone || undefined,
      password_hash: await hashPassword(password),
      role: "user",
      contribution_score: 0,
      preferred_transport: "bus",
      created_at: new Date().toISOString(),
    };
    db.users.push(user);
    save();

    const token = signToken(user);
    return NextResponse.json({ user: publicUser(user), token }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
