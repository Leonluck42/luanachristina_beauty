import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getRequest } from "@tanstack/react-start/server";
import { getSql } from "@/lib/db";

const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const scrypt = (password: string, salt: string) => scryptSync(password, salt, 32).toString("hex");

// Confere a senha, com limite de 5 tentativas por IP e 30 no total por hora.
async function attempt(password: string) {
  const sql = await getSql();
  const ip = getRequest().headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  await sql`delete from admin_attempts where created_at < now() - interval '1 hour'`;
  // Registra antes de conferir, para tentativas simultâneas também contarem.
  const [row] = await sql<{ id: number }>`insert into admin_attempts (ip) values (${ip}) returning id`;
  const [n] = await sql<{ mine: number; total: number }>`select count(*) filter (where ip = ${ip})::int as mine, count(*)::int as total from admin_attempts`;
  if (Number(n?.mine) > 5 || Number(n?.total) > 30) {
    await sql`delete from admin_attempts where id = ${row?.id}`;
    return "Muitas tentativas. Espere 1 hora.";
  }
  const [studio] = await sql<{ admin_hash: string }>`select admin_hash from studio where id = 1`;
  const [salt = "", hash = ""] = (studio?.admin_hash ?? "").split(":");
  const a = Buffer.from(scrypt(password, salt));
  const b = Buffer.from(hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "Senha errada.";
  await sql`delete from admin_attempts where ip = ${ip}`;
  return "";
}

export async function login(password: string) {
  const error = await attempt(password);
  if (error) return { ok: false as const, error };
  const sql = await getSql();
  const token = randomBytes(32).toString("hex");
  await sql`delete from admin_sessions where expires_at < now()`;
  await sql`insert into admin_sessions (token_hash, expires_at) values (${sha(token)}, now() + interval '7 days')`;
  return { ok: true as const, token };
}

export async function requireAdmin(token: string) {
  const sql = await getSql();
  const rows = await sql`select 1 from admin_sessions where token_hash = ${sha(token)} and expires_at > now()`;
  if (!rows.length) throw new Error("Sessão expirada. Digite a senha de novo.");
}

export async function logout(token: string) {
  const sql = await getSql();
  await sql`delete from admin_sessions where token_hash = ${sha(token)}`;
}

export async function changePassword(token: string, current: string, next: string) {
  await requireAdmin(token);
  const error = await attempt(current);
  if (error) return { ok: false as const, error };
  const sql = await getSql();
  const salt = randomBytes(16).toString("hex");
  await sql`update studio set admin_hash = ${`${salt}:${scrypt(next, salt)}`} where id = 1`;
  await sql`delete from admin_sessions where token_hash <> ${sha(token)}`;
  return { ok: true as const };
}
