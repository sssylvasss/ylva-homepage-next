// Creates the shop content types (shopVariant, shopProduct, shopPage).
// Usage: npm run shop:migrate
// Skips the migration if any of the types already exist, so it is safe to rerun.
import path from "node:path";
import { runMigration } from "contentful-migration";
import {
  cma,
  ENVIRONMENT_ID,
  MANAGEMENT_TOKEN,
  SPACE_ID,
  getDefaultLocale,
} from "../lib/cma";

const SHOP_TYPES = ["shopVariant", "shopProduct", "shopPage"];

async function main() {
  const existing = await cma.contentType.getMany({ query: { limit: 1000 } });
  const found = existing.items
    .map((ct) => ct.sys.id)
    .filter((id) => SHOP_TYPES.includes(id));
  if (found.length > 0) {
    console.log(`Already in Contentful: ${found.join(", ")}. Nothing to do.`);
    if (found.length < SHOP_TYPES.length) {
      console.log("Some shop types are missing. Check the space by hand.");
      process.exitCode = 1;
    }
    return;
  }

  process.env.CONTENTFUL_DEFAULT_LOCALE = await getDefaultLocale();
  console.log(
    `Creating shop content types in environment "${ENVIRONMENT_ID}" (locale ${process.env.CONTENTFUL_DEFAULT_LOCALE})`
  );
  await runMigration({
    filePath: path.join(import.meta.dirname, "migrations/001-shop.cjs"),
    spaceId: SPACE_ID,
    environmentId: ENVIRONMENT_ID,
    accessToken: MANAGEMENT_TOKEN,
    yes: true,
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
