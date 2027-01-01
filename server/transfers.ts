// Transfer codes: a saved game (and who its player is) parked for a few minutes under a short one-time code. The game makes
// them (POST /api/transfer), and so does the admin page for a player who can't (admin/index.ts).
import { createHash, randomBytes } from "node:crypto";
import { sql, TRANSFER_MINUTES } from "./db";

/** largest saved game a transfer code can carry */
export const MAX_TRANSFER_CHARS = 1_000_000;
/** transfer code letters: no 0/O, 1/I/L or other look-alikes */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** park this text under a new code (null: no free code found, try again) */
export async function parkTransfer(data: string): Promise<{ code: string; minutes: number } | null> {
  await sql`delete from transfers where expires_at < now()`;
  for (let tries = 0; tries < 5; tries++) {
    const bytes = randomBytes(CODE_LENGTH);
    let code = "";
    for (const x of bytes) code += CODE_CHARS[x % CODE_CHARS.length];
    const r = await sql`insert into transfers (code, data, expires_at) values (${code}, ${data}, now() + ${TRANSFER_MINUTES + " minutes"}::interval) on conflict do nothing returning code`;
    if (r.length) return { code, minutes: TRANSFER_MINUTES };
  }
  return null;
}

/** A code for a player's cloud save, made without any of their devices. Only the hash of their own token is known here, so
 *  the new device gets a token of its own (device_tokens); the devices they already have stay signed in.
 *  "no save": they have no cloud save, so there is no game to hand over. */
export async function codeForPlayer(player: string): Promise<{ code: string; minutes: number } | "no save" | null> {
  const [p] = await sql`select p.id, p.name, s.data, s.rev from players p join saves s on s.player_id = p.id where p.id = ${player}`;
  if (!p) return "no save";
  const token = randomBytes(32).toString("hex");
  // (the same bundle as the game's own codes: src/main.ts, `transfer`)
  const made = await parkTransfer(JSON.stringify({ save: JSON.parse(p.data), player: { id: p.id, name: p.name, token }, cloud: { rev: Number(p.rev) } }));
  if (made) await sql`insert into device_tokens (token_hash, player_id) values (${hashToken(token)}, ${p.id})`;
  return made;
}
