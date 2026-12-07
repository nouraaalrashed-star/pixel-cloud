import { Router, type IRouter } from "express";

const router: IRouter = Router();

function isServerSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  if (key.split(".").length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(key.split(".")[1], "base64url").toString("utf8"),
      ) as { role?: string };
      if (payload.role === "service_role") return true;
    } catch {
      // Not a JWT; allow publishable key formats.
    }
  }
  return false;
}

router.get("/supabase-config", (_req, res): void => {
  res.set("Cache-Control", "no-store");
  const url = process.env.SUPABASE_URL?.trim();
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const anonKey = publishableKey || process.env.SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    res.status(503).json({
      error: "Supabase configuration is missing. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.",
    });
    return;
  }

  if (isServerSecretKey(anonKey)) {
    res.status(503).json({
      error:
        "SUPABASE_ANON_KEY is set to a secret/service_role key. Replace it with your Supabase Publishable key (sb_publishable_...) or Legacy anon key.",
    });
    return;
  }

  res.json({ url, anonKey });
});

export default router;
