import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/store";
import { publicUser, signToken, verifyPassword } from "@/lib/server/auth";
import bcrypt from "bcryptjs";

export async function POST(req: Request) {
  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  const db = getDb();
  let user = db.users.find((u) => u.email === email);

  // Auto-create admin on first login attempt with default credentials
  if (!user && email === "admin@aismarttransport.et") {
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
    const { save } = await import("@/lib/server/store");
    save();
  }

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: "invalid email or password" }, { status: 401 });
  }

  return NextResponse.json({ user: publicUser(user), token: signToken(user) });
}
