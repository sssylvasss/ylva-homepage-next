// Creates and publishes the shop content in Contentful: print files, product images,
// variants, products (inactive until reviewed) and the policy pages from Shopify.
//
// Usage:
//   npm run shop:upload -- --dry-run      show what would be created, change nothing
//   npm run shop:upload                   create what is missing
//   npm run shop:upload -- --source=/path/to/shop-upload
//   npm run shop:upload -- --shopify-dir=/path/to/saved-pages   (default <source>/shopify)
//
// If Shopify blocks the script (429), save the pages from a browser into the
// shopify folder: products.json, policies/<name>.html ("Webpage, HTML only"),
// and if needed mockups/<handle>.jpg. Saved files are used instead of fetching.
//
// Safe to rerun: every asset and entry has a fixed ID. Anything that already exists
// is left as it is. The only exception is an item an interrupted run created but
// never published: it is processed and published. Files in the source folder are
// only read.
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parse } from "node-html-parser";
import type { Document } from "@contentful/rich-text-types";
import type { AssetProps, EntryProps } from "contentful-management";
import { ROOT, cma, getDefaultLocale, isNotFound } from "../lib/cma";
import { htmlToRichText, richTextToPlain } from "../lib/html-to-rich-text";
import { POLICIES, SIZES, WORKS, gelatoProductUid, type SizeKey, type Work } from "./works";

const SHOP_ORIGIN = "https://shop.ylvalandofflindberg.com";
const DRY_RUN = process.argv.includes("--dry-run");
const SOURCE =
  process.argv.find((a) => a.startsWith("--source="))?.slice("--source=".length) ??
  path.join(os.homedir(), "Documents/shop-upload");
const PRINT_DIR = path.join(SOURCE, "gelato-jpg");
// Pages saved from the browser, used instead of fetching when present:
//   products.json, policies/<shopify-path>.html, mockups/<handle>.<ext> (optional)
const SHOPIFY_DIR =
  process.argv.find((a) => a.startsWith("--shopify-dir="))?.slice("--shopify-dir=".length) ??
  path.join(SOURCE, "shopify");
const SHOP_IMG_DIR = path.join(SOURCE, "shop-bilder");
// Downloads (Shopify mockups, products.json) are kept outside the repo and outside SOURCE.
const CACHE_DIR = path.join(os.tmpdir(), "ylva-shop-upload");
const MIN_DPI = 150;

let LOCALE = "en-US";
const warnings: string[] = [];
const warn = (message: string) => {
  warnings.push(message);
  console.warn(`  ! ${message}`);
};
const localized = <T>(value: T) => ({ [LOCALE]: value });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------- files

async function exists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

// Pixel size of a JPEG, read from its SOF marker.
async function jpegSize(file: string): Promise<{ width: number; height: number }> {
  const handle = await fs.open(file, "r");
  try {
    const buffer = Buffer.alloc(256 * 1024);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    let i = 2;
    while (i + 9 < bytesRead) {
      if (buffer[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buffer[i + 1];
      const isSof =
        marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof) {
        return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
      }
      i += 2 + buffer.readUInt16BE(i + 2);
    }
  } finally {
    await handle.close();
  }
  throw new Error(`Could not read the pixel size of ${path.basename(file)}`);
}

// Picks Gelato's orientation from the print file and checks shape and resolution.
async function checkPrintFile(file: string, size: SizeKey): Promise<"ver" | "hor"> {
  const { width, height } = await jpegSize(file);
  const orientation = width > height ? "hor" : "ver";
  const spec = SIZES[size];
  const [wMm, hMm] =
    orientation === "hor" ? [spec.heightMm, spec.widthMm] : [spec.widthMm, spec.heightMm];
  const expected = wMm / hMm;
  const actual = width / height;
  if (Math.abs(actual - expected) / expected > 0.01) {
    warn(
      `${path.basename(file)} is ${width}x${height} px (ratio ${actual.toFixed(3)}), ` +
        `expected ${expected.toFixed(3)} for ${size}. Gelato will crop or pad it.`
    );
  }
  const dpi = Math.min(width / (wMm / 25.4), height / (hMm / 25.4));
  if (dpi < MIN_DPI) {
    warn(`${path.basename(file)} is only ${Math.round(dpi)} dpi at ${size}.`);
  }
  return orientation;
}

// ---------------------------------------------------------------- Shopify

// Shopify's bot protection answers 429 to unusual User-Agents, so the requests
// look like an ordinary browser's. This only reads Ylva's own public store.
const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
  "Accept-Language": "en-GB,en;q=0.9,sv;q=0.8",
};
const ACCEPT = {
  json: "application/json,text/plain;q=0.9,*/*;q=0.8",
  html: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  image: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
};

async function fetchWithBackoff(url: string, accept: keyof typeof ACCEPT): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { ...BROWSER_HEADERS, Accept: ACCEPT[accept] } });
    if (response.status !== 429 && response.status < 500) return response;
    if (attempt >= 8) throw new Error(`${url} answered ${response.status} after ${attempt} tries`);
    const retryAfter = Number(response.headers.get("retry-after"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * attempt;
    console.log(`  ${url} answered ${response.status}, waiting ${Math.round(wait / 1000)} s`);
    await sleep(wait);
  }
}

interface ShopifyProduct {
  handle: string;
  title: string;
  body_html: string;
  images: { src: string }[];
}

async function shopifyProducts(): Promise<ShopifyProduct[]> {
  const saved = path.join(SHOPIFY_DIR, "products.json");
  if (await exists(saved)) {
    console.log(`Shopify products: read from ${saved}`);
    return JSON.parse(await fs.readFile(saved, "utf8")).products;
  }
  const cache = path.join(CACHE_DIR, "products.json");
  if (await exists(cache)) {
    return JSON.parse(await fs.readFile(cache, "utf8")).products;
  }
  const response = await fetchWithBackoff(`${SHOP_ORIGIN}/products.json?limit=250`, "json");
  if (!response.ok) throw new Error(`products.json answered ${response.status}`);
  const body = await response.text();
  await fs.writeFile(cache, body);
  return JSON.parse(body).products;
}

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function findShopifyProduct(work: Work, products: ShopifyProduct[]): ShopifyProduct | undefined {
  if (work.shopifyHandle) return products.find((p) => p.handle === work.shopifyHandle);
  const title = normalize(work.title);
  return (
    products.find((p) => normalize(p.title) === title) ??
    products.find((p) => normalize(p.title).startsWith(title) || title.startsWith(normalize(p.title)))
  );
}

// A mockup saved by hand as mockups/<handle>.jpg (or .png/.webp) wins over downloading.
async function findSavedMockup(handle: string): Promise<string | undefined> {
  for (const ext of [".jpg", ".jpeg", ".png", ".webp"]) {
    const file = path.join(SHOPIFY_DIR, "mockups", `${handle}${ext}`);
    if (await exists(file)) return file;
  }
  return undefined;
}

async function downloadToCache(url: string, name: string): Promise<string> {
  const file = path.join(CACHE_DIR, name);
  if (await exists(file)) return file;
  const response = await fetchWithBackoff(url.startsWith("//") ? `https:${url}` : url, "image");
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  await fs.writeFile(file, Buffer.from(await response.arrayBuffer()));
  return file;
}

async function shopifyPolicy(shopifyPath: string): Promise<string> {
  const saved = path.join(SHOPIFY_DIR, "policies", `${shopifyPath}.html`);
  let html: string;
  if (await exists(saved)) {
    console.log(`  policy ${shopifyPath}: read from ${path.relative(SOURCE, saved)}`);
    html = await fs.readFile(saved, "utf8");
  } else {
    const response = await fetchWithBackoff(`${SHOP_ORIGIN}/policies/${shopifyPath}`, "html");
    if (!response.ok) throw new Error(`/policies/${shopifyPath} answered ${response.status}`);
    html = await response.text();
  }
  const root = parse(html);
  const body = root.querySelector(".shopify-policy__body") ?? root.querySelector(".rte");
  if (!body) throw new Error(`No policy text found on /policies/${shopifyPath}`);
  return body.innerHTML;
}

// Shopify handle -> new slug, filled in before products and policies are converted.
const handleToSlug = new Map<string, string>();

// Links inside descriptions and policies still point at Shopify paths. Rewrite them
// to the new site, and warn about any old-shop link this does not cover.
function rewriteShopifyLinks(label: string, doc: Document): Document {
  const rewrite = (href: string): string => {
    let url: URL;
    try {
      url = new URL(href, SHOP_ORIGIN);
    } catch {
      return href;
    }
    const isOldShop = url.origin === SHOP_ORIGIN;
    if (!isOldShop) return href; // external link, or mailto:
    const p = url.pathname.replace(/\/$/, "");
    const policy = POLICIES.find((x) => p === `/policies/${x.shopifyPath}`);
    if (policy) return `/shop/policies/${policy.slug}`;
    const product = p.match(/^\/products\/([^/]+)$/);
    if (product && handleToSlug.has(product[1])) return `/shop/${handleToSlug.get(product[1])}`;
    if (p === "" || p.startsWith("/collections")) return "/shop";
    if (p === "/pages/contact") return "/contact";
    if (p === "/pages/withdrawal-form") return "/shop/withdrawal";
    warn(`${label} links to ${href} on the old shop. Fix the link in Contentful.`);
    return href;
  };
  const walk = (node: { nodeType: string; data?: { uri?: string }; content?: unknown[] }) => {
    if (node.nodeType === "hyperlink" && node.data?.uri) node.data.uri = rewrite(node.data.uri);
    (node.content as (typeof node)[] | undefined)?.forEach(walk);
  };
  walk(doc as never);
  return doc;
}

function checkDashes(label: string, doc: Document) {
  const plain = richTextToPlain(doc);
  const count = (plain.match(/—/g) ?? []).length;
  if (count) warn(`${label} contains ${count} em dash(es). Edit them out in Contentful.`);
}

// ---------------------------------------------------------------- Contentful

type Status = "exists" | "created" | "finished";

async function getAsset(id: string): Promise<AssetProps | undefined> {
  try {
    return await cma.asset.get({ assetId: id });
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

async function getEntry(id: string): Promise<EntryProps | undefined> {
  try {
    return await cma.entry.get({ entryId: id });
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

async function processAndPublish(asset: AssetProps): Promise<void> {
  let current = asset;
  if (!current.fields.file?.[LOCALE]?.url) {
    current = await cma.asset.processForAllLocales({}, current, {
      processingCheckRetries: 60,
      processingCheckWait: 2000,
    });
  }
  await cma.asset.publish({ assetId: current.sys.id }, current);
}

async function ensureAsset(
  id: string,
  file: string,
  title: string,
  description: string
): Promise<Status> {
  const existing = await getAsset(id);
  if (existing) {
    if (existing.sys.publishedVersion || DRY_RUN) return "exists";
    await processAndPublish(existing);
    return "finished";
  }
  const { size } = await fs.stat(file);
  console.log(`  + asset ${id} (${path.basename(file)}, ${(size / 1e6).toFixed(1)} MB)`);
  if (DRY_RUN) return "created";
  const upload = await cma.upload.create({}, { file: createReadStream(file) });
  const asset = await cma.asset.createWithId(
    { assetId: id },
    {
      fields: {
        title: localized(title),
        description: localized(description),
        file: localized({
          contentType: MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
          fileName: path.basename(file),
          uploadFrom: { sys: { type: "Link", linkType: "Upload", id: upload.sys.id } },
        }),
      },
    }
  );
  await processAndPublish(asset);
  return "created";
}

async function ensureEntry(
  id: string,
  contentTypeId: string,
  fields: Record<string, unknown>
): Promise<Status> {
  const existing = await getEntry(id);
  if (existing) {
    if (existing.sys.publishedVersion || DRY_RUN) return "exists";
    await cma.entry.publish({ entryId: id }, existing);
    return "finished";
  }
  console.log(`  + ${contentTypeId} ${id}`);
  if (DRY_RUN) return "created";
  const localizedFields = Object.fromEntries(
    Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, localized(value)])
  );
  const entry = await cma.entry.createWithId(
    { entryId: id, contentTypeId },
    { fields: localizedFields }
  );
  await cma.entry.publish({ entryId: id }, entry);
  return "created";
}

const link = (type: "Asset" | "Entry", id: string) => ({
  sys: { type: "Link", linkType: type, id },
});

function seoDescription(title: string): string {
  const text = `Art print of the paper collage ${title} by Swedish artist Ylva Landoff Lindberg.`;
  if (text.length <= 160) return text;
  return text.slice(0, 157).replace(/\s+\S*$/, "") + "...";
}

// ---------------------------------------------------------------- main

async function uploadWork(work: Work, index: number, products: ShopifyProduct[]) {
  console.log(`\n${work.title}`);
  const shopify = findShopifyProduct(work, products);
  if (!shopify) {
    warn(`No Shopify product matches "${work.title}". Set shopifyHandle in works.ts.`);
    return;
  }
  console.log(`  Shopify handle: ${shopify.handle}`);

  // Product images, in order: flat mockup, full image, detail crop.
  const imageIds: string[] = [];
  const mockupUrl = shopify.images[0]?.src;
  const savedMockup = await findSavedMockup(shopify.handle);
  if (savedMockup || mockupUrl) {
    const file =
      savedMockup ??
      (await downloadToCache(
        mockupUrl,
        `${work.prefix}_mockup${path.extname(new URL(mockupUrl, SHOP_ORIGIN).pathname) || ".jpg"}`
      ));
    const id = `img-${work.prefix}-mockup`;
    await ensureAsset(id, file, `${work.title}, print with white border`, `${work.title}, art print with white border`);
    imageIds.push(id);
  } else {
    warn(`Shopify product ${shopify.handle} has no images, so no flat mockup.`);
  }
  for (const [suffix, label] of [
    ["hel", "full image"],
    ["detalj", "detail"],
  ] as const) {
    const file = path.join(SHOP_IMG_DIR, `${work.prefix}_${suffix}.jpg`);
    if (!(await exists(file))) {
      warn(`Missing ${path.relative(SOURCE, file)}`);
      continue;
    }
    const id = `img-${work.prefix}-${suffix}`;
    await ensureAsset(id, file, `${work.title}, ${label}`, `${work.title}, paper collage by Ylva Landoff Lindberg, ${label}`);
    imageIds.push(id);
  }

  // Variants
  const variantIds: string[] = [];
  for (const size of work.sizes) {
    const spec = SIZES[size];
    const printFile = path.join(
      PRINT_DIR,
      `${work.prefix}_${size}_${spec.borderless ? "utfallande" : "v2"}.jpg`
    );
    if (!(await exists(printFile))) {
      warn(`Missing print file ${path.relative(SOURCE, printFile)}. Variant ${size} skipped.`);
      continue;
    }
    const orientation = await checkPrintFile(printFile, size);
    const printId = `print-${work.prefix}-${size}`;
    await ensureAsset(printId, printFile, `Print file: ${work.title} ${size}`, `Gelato print file, ${spec.label}${spec.borderless ? ", borderless" : ""}`);

    let variantImageId: string | undefined;
    if (spec.borderless) {
      const file = path.join(SHOP_IMG_DIR, `${work.prefix}_utfallande.jpg`);
      if (await exists(file)) {
        variantImageId = `img-${work.prefix}-utfallande`;
        await ensureAsset(variantImageId, file, `${work.title}, borderless print`, `${work.title}, borderless art print`);
      } else {
        warn(`Missing ${path.relative(SOURCE, file)} (variant image for ${size}).`);
      }
    }

    const variantId = `shopVariant-${work.prefix}-${size}`;
    await ensureEntry(variantId, "shopVariant", {
      internalName: `${work.title} ${size}`,
      sizeLabel: spec.label,
      price: spec.price,
      borderless: spec.borderless,
      gelatoProductUid: gelatoProductUid(size, orientation),
      printFile: link("Asset", printId),
      image: variantImageId ? link("Asset", variantImageId) : undefined,
    });
    variantIds.push(variantId);
  }

  if (variantIds.length === 0) {
    warn(`${work.title} has no variants, so the product was not created.`);
    return;
  }
  const description = rewriteShopifyLinks(`Description of ${work.title}`, htmlToRichText(shopify.body_html ?? ""));
  checkDashes(`Description of ${work.title}`, description);
  await ensureEntry(`shopProduct-${work.prefix}`, "shopProduct", {
    title: work.title,
    slug: work.slug,
    description,
    images: imageIds.map((id) => link("Asset", id)),
    variants: variantIds.map((id) => link("Entry", id)),
    seoTitle: `${work.title}, art print`,
    seoDescription: seoDescription(work.title),
    sortOrder: (index + 1) * 10,
    active: false,
  });
  return { handle: shopify.handle, slug: work.slug };
}

async function main() {
  console.log(DRY_RUN ? "DRY RUN: nothing is written to Contentful.\n" : "");
  for (const dir of [PRINT_DIR, SHOP_IMG_DIR]) {
    if (!(await exists(dir))) {
      console.error(`Folder not found: ${dir}`);
      process.exit(1);
    }
  }
  await fs.mkdir(CACHE_DIR, { recursive: true });

  LOCALE = await getDefaultLocale();
  const types = await cma.contentType.getMany({ query: { limit: 1000 } });
  const missingTypes = ["shopVariant", "shopProduct", "shopPage"].filter(
    (id) => !types.items.some((ct) => ct.sys.id === id)
  );
  if (missingTypes.length) {
    const message = `Content types missing: ${missingTypes.join(", ")}. Run npm run shop:migrate first.`;
    if (!DRY_RUN) {
      console.error(message);
      process.exit(1);
    }
    warn(message);
  }

  const products = await shopifyProducts();
  console.log(`Shopify: ${products.length} products in products.json`);

  for (const work of WORKS) {
    const match = findShopifyProduct(work, products);
    if (match) handleToSlug.set(match.handle, work.slug);
  }

  const redirects: { handle: string; slug: string }[] = [];
  for (const [index, work] of WORKS.entries()) {
    const result = await uploadWork(work, index, products);
    if (result) redirects.push(result);
  }

  console.log("\nPolicy pages");
  for (const policy of POLICIES) {
    const html = await shopifyPolicy(policy.shopifyPath);
    const body = rewriteShopifyLinks(`Policy ${policy.slug}`, htmlToRichText(html));
    checkDashes(`Policy ${policy.slug}`, body);
    await ensureEntry(`shopPage-${policy.slug}`, "shopPage", {
      title: policy.title,
      slug: policy.slug,
      body,
    });
  }

  console.log("\nShopify handle -> new slug, saved to shop-redirects.json for next.config.js:");
  for (const { handle, slug } of redirects) console.log(`  /products/${handle} -> /shop/${slug}`);
  await fs.writeFile(
    path.join(ROOT, "shop-redirects.json"),
    JSON.stringify(redirects, null, 2) + "\n"
  );

  console.log(warnings.length ? `\n${warnings.length} warning(s):` : "\nNo warnings.");
  for (const message of warnings) console.log(`  - ${message}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
