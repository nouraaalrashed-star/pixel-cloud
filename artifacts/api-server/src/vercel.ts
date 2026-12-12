import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import app from "./app";
import { seedStoreCatalog } from "./lib/store-catalog";

let catalogSeed: Promise<void> | undefined;
const appRequestListener = app as unknown as RequestListener;

function ensureCatalogSeeded(): Promise<void> {
  if (!catalogSeed) {
    catalogSeed = seedStoreCatalog().catch((error: unknown) => {
      catalogSeed = undefined;
      throw error;
    });
  }
  return catalogSeed;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    await ensureCatalogSeeded();
    appRequestListener(req, res);
  } catch (error) {
    console.error("Unable to initialize the store catalog.", error);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      error: "The store is temporarily unavailable. Please try again.",
    }));
  }
}
