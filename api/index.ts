// @ts-nocheck
import app from "../artifacts/api-server/src/app";
import { seedStoreCatalog } from "../artifacts/api-server/src/lib/store-catalog";

let catalogSeed: Promise<void> | undefined;
type AppRequest = Parameters<typeof app>[0];
type AppResponse = Parameters<typeof app>[1];
type AppRequestListener = (req: AppRequest, res: AppResponse) => void;
const appRequestListener = app as unknown as AppRequestListener;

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
  req: AppRequest,
  res: AppResponse,
): Promise<void> {
  try {
    await ensureCatalogSeeded();
    appRequestListener(req, res);
  } catch (error) {
    console.error("Unable to initialize the store catalog.", error);
    res.status(503).json({
      error: "The store is temporarily unavailable. Please try again.",
    });
  }
}
