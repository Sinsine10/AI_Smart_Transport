import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";
import { User } from "./types";

const SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signToken(user: Pick<User, "id" | "email" | "role">) {
  return jwt.sign({ user_id: user.id, email: user.email, role: user.role }, SECRET, { expiresIn: "72h" });
}

export function verifyToken(token: string): { user_id: string; email: string; role: string } | null {
  try {
    return jwt.verify(token, SECRET) as { user_id: string; email: string; role: string };
  } catch {
    return null;
  }
}

export function getAuth(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  return verifyToken(auth.slice(7));
}

export function publicUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    contribution_score: u.contribution_score,
    preferred_transport: u.preferred_transport,
    home_lat: u.home_lat,
    home_lng: u.home_lng,
    work_lat: u.work_lat,
    work_lng: u.work_lng,
    created_at: u.created_at,
  };
}
