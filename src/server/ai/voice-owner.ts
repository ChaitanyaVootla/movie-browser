/**
 * Who a live voice session belongs to: the signed-in user, else the client IP
 * (the same keys the rate limiter uses). Audio, end and event requests for a
 * session id that another owner opened read as 404.
 */
import { headers } from "next/headers";
import { getUserIdForDb } from "@/lib/user-id";
import { getClientIp } from "./chat-rate-limit";

export async function voiceOwner(): Promise<{ key: string; userId: string | null; ip: string }> {
  const userId = (await getUserIdForDb())?.toString() ?? null;
  const ip = getClientIp(await headers());
  return { key: userId ? `u:${userId}` : `ip:${ip}`, userId, ip };
}
