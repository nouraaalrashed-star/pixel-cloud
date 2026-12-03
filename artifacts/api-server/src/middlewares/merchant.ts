import { clerkClient, getAuth } from "@clerk/express";
import type { RequestHandler } from "express";
import { getClerkProxyHost } from "./clerkProxyMiddleware";

export const requireMerchant: RequestHandler = async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in to access the merchant catalog." });
    return;
  }
  // Read trusted server-side metadata, not browser input or stale session claims.
  const user = await clerkClient.users.getUser(userId).catch((error: unknown) => {
    if ((error as { status?: number })?.status === 404) return null;
    throw error;
  });
  if (!user) {
    res.status(401).json({ error: "This account no longer exists. Sign in again." });
    return;
  }
  if (user.publicMetadata.role !== "merchant") {
    res.status(403).json({ error: "This account does not have merchant access. Ask the store owner to grant access." });
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.get("origin");
    let sameOrigin = false;
    try {
      sameOrigin = !!origin && new URL(origin).host === getClerkProxyHost(req);
    } catch { /* Invalid origin is rejected below. */ }
    if (!sameOrigin || req.get("sec-fetch-site") === "cross-site" || !req.is("application/json")) {
      res.status(403).json({ error: "Only same-origin JSON requests are accepted." });
      return;
    }
  }
  next();
};
