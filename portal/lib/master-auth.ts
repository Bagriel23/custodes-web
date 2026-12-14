import { env } from "cloudflare:workers";

export type GuildRole = "player" | "pending" | "master" | "admin";
type Account = {userId:string;email:string};

export async function guildRole(user: Account | null): Promise<GuildRole> {
  if (!user) return "player";
  if (!env.DB) throw new Error("Database binding missing");
  return (await env.DB.prepare("SELECT role FROM guild_master_roles WHERE user_id = ?")
    .bind(user.userId).first<GuildRole>("role")) ?? "player";
}

export async function isGuildMaster(user: Account | null): Promise<boolean> {
  const role = await guildRole(user);
  return role === "master" || role === "admin";
}
