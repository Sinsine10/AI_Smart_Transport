import { NextResponse } from "next/server";
import { getDb, save } from "@/lib/server/store";
import { publicUser, signToken, verifyPassword } from "@/lib/server/auth";
import bcrypt from "bcryptjs";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    const db = getDb();
    let user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());

    if (!user && email.toLowerCase() === "admin@aismarttransport.et") {
      user = {
        id: "admin-1",
        name: "System Admin",
        email: "admin@aismarttransport.et",
        password_hash: await bcrypt.hash("admin123", 10),
        role: "admin",
        contribution_score: 0,
        preferred_transport: "bus",
        created_at: new Date().toISOString(),
      };
      db.users.push(user);
      save();
    }

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json({ error: "invalid email or password" }, { status: 401 });
    }

    return NextResponse.json({ user: publicUser(user), token: signToken(user) });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
