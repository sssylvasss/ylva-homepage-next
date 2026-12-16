import "server-only";
import type { Asset, EntryFieldTypes, UnresolvedLink } from "contentful";
import type { Document } from "@contentful/rich-text-types";
import { client } from "../contentfulServer";

// Server-only. Print-file URLs and Gelato UIDs are read in one place only,
// fetchFulfilmentVariants, which the Stripe webhook calls to create the Gelato order.
// Pages get PublicProduct and checkout gets OrderVariant; neither contains them.

type ShopVariantSkeleton = {
  contentTypeId: "shopVariant";
  fields: {
    internalName: EntryFieldTypes.Symbol;
    sizeLabel: EntryFieldTypes.Symbol;
    price: EntryFieldTypes.Integer;
    borderless: EntryFieldTypes.Boolean;
    gelatoProductUid: EntryFieldTypes.Symbol;
    printFile: EntryFieldTypes.AssetLink;
    image?: EntryFieldTypes.AssetLink;
  };
};

type ShopProductSkeleton = {
  contentTypeId: "shopProduct";
  fields: {
    title: EntryFieldTypes.Symbol;
    slug: EntryFieldTypes.Symbol;
    description?: EntryFieldTypes.RichText;
    images?: EntryFieldTypes.Array<EntryFieldTypes.AssetLink>;
    variants: EntryFieldTypes.Array<EntryFieldTypes.EntryLink<ShopVariantSkeleton>>;
    seoTitle?: EntryFieldTypes.Symbol;
    seoDescription?: EntryFieldTypes.Symbol;
    sortOrder?: EntryFieldTypes.Integer;
    active?: EntryFieldTypes.Boolean;
  };
};

type ShopPageSkeleton = {
  contentTypeId: "shopPage";
  fields: {
    title: EntryFieldTypes.Symbol;
    slug: EntryFieldTypes.Symbol;
    body?: EntryFieldTypes.RichText;
  };
};

export interface ShopImage {
  url: string;
  width: number;
  height: number;
  alt: string;
}

export interface PublicVariant {
  id: string;
  sizeLabel: string;
  price: number;
  borderless: boolean;
  image?: ShopImage;
}

export interface PublicProduct {
  id: string;
  title: string;
  slug: string;
  description?: Document;
  images: ShopImage[];
  variants: PublicVariant[];
  seoTitle?: string;
  seoDescription?: string;
}

// What checkout needs to charge for one variant. The print file and Gelato UID are
// only checked for, so nothing can be sold that cannot be printed; they are not kept.
export interface OrderVariant {
  id: string;
  productTitle: string;
  sizeLabel: string;
  price: number;
  borderless: boolean;
}

// What the webhook needs to verify the amount and create the Gelato order.
export interface FulfilmentVariant extends OrderVariant {
  gelatoProductUid: string;
  printFileUrl: string;
}

export interface ShopPage {
  title: string;
  slug: string;
  body?: Document;
}

type MaybeAsset = Asset<"WITHOUT_UNRESOLVABLE_LINKS"> | UnresolvedLink<"Asset"> | undefined;

const httpsUrl = (url: string) => (url.startsWith("//") ? `https:${url}` : url);

function toImage(asset: MaybeAsset): ShopImage | undefined {
  if (!asset || !("fields" in asset)) return undefined;
  const file = asset.fields.file;
  const details = file?.details as { image?: { width: number; height: number } } | undefined;
  if (!file?.url || !details?.image) return undefined;
  return {
    url: httpsUrl(file.url),
    width: details.image.width,
    height: details.image.height,
    alt: (asset.fields.description || asset.fields.title || "") as string,
  };
}

// During review, inactive products can be shown locally with SHOP_SHOW_INACTIVE=true.
const showInactive = () => process.env.SHOP_SHOW_INACTIVE === "true";

// Contentful answers unknownContentType for a content type that does not exist yet.
// Before `npm run shop:migrate` has run, the shop is empty instead of breaking the build.
function emptyIfNoContentType(error: unknown): never[] {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (message.includes("unknownContentType")) {
    console.warn("[shop] Shop content types not found in Contentful. Run npm run shop:migrate.");
    return [];
  }
  throw error;
}

async function fetchProductEntries(slug?: string, includeInactive = false) {
  const entries = await client.withoutUnresolvableLinks
    .getEntries<ShopProductSkeleton>({
      content_type: "shopProduct",
      include: 2,
      limit: 200,
      ...(slug ? { "fields.slug": slug } : {}),
    })
    .catch((error) => ({ items: emptyIfNoContentType(error) }));
  return entries.items
    .filter((item) => includeInactive || showInactive() || item.fields.active !== false)
    .sort((a, b) => (a.fields.sortOrder ?? 0) - (b.fields.sortOrder ?? 0));
}

type ProductEntry = Awaited<ReturnType<typeof fetchProductEntries>>[number];

function toPublicProduct(item: ProductEntry): PublicProduct {
  const f = item.fields;
  return {
    id: item.sys.id,
    title: f.title,
    slug: f.slug,
    description: f.description,
    images: (f.images ?? []).map(toImage).filter((i): i is ShopImage => Boolean(i)),
    variants: (f.variants ?? []).flatMap((v) =>
      v && "fields" in v
        ? [
            {
              id: v.sys.id,
              sizeLabel: v.fields.sizeLabel,
              price: v.fields.price,
              borderless: v.fields.borderless,
              image: toImage(v.fields.image),
            },
          ]
        : []
    ),
    seoTitle: f.seoTitle,
    seoDescription: f.seoDescription,
  };
}

export async function fetchShopProducts(): Promise<PublicProduct[]> {
  return (await fetchProductEntries()).map(toPublicProduct);
}

export async function fetchShopProduct(slug: string): Promise<PublicProduct | undefined> {
  const [item] = await fetchProductEntries(slug);
  return item ? toPublicProduct(item) : undefined;
}

// Variants that can be bought right now, keyed by variant id.
// Prices come from here, never from the browser.
export async function fetchOrderVariants(): Promise<Map<string, OrderVariant>> {
  const map = new Map<string, OrderVariant>();
  for (const item of await fetchProductEntries()) {
    for (const v of item.fields.variants ?? []) {
      if (!v || !("fields" in v)) continue;
      const print = v.fields.printFile;
      const hasPrintFile = Boolean(print && "fields" in print && print.fields.file?.url);
      if (!hasPrintFile || !v.fields.gelatoProductUid) continue;
      map.set(v.sys.id, {
        id: v.sys.id,
        productTitle: item.fields.title,
        sizeLabel: v.fields.sizeLabel,
        price: v.fields.price,
        borderless: v.fields.borderless,
      });
    }
  }
  return map;
}

// Webhook only. Price, Gelato UID and print-file URL for the given variants, read
// fresh from Contentful. Includes inactive products, so an order paid just before a
// product was switched off can still be printed. Unknown ids are left out.
export async function fetchFulfilmentVariants(
  variantIds: string[]
): Promise<Map<string, FulfilmentVariant>> {
  const wanted = new Set(variantIds);
  const map = new Map<string, FulfilmentVariant>();
  for (const item of await fetchProductEntries(undefined, true)) {
    for (const v of item.fields.variants ?? []) {
      if (!v || !("fields" in v) || !wanted.has(v.sys.id)) continue;
      const print = v.fields.printFile;
      const url = print && "fields" in print ? print.fields.file?.url : undefined;
      if (!url || !v.fields.gelatoProductUid) continue;
      map.set(v.sys.id, {
        id: v.sys.id,
        productTitle: item.fields.title,
        sizeLabel: v.fields.sizeLabel,
        price: v.fields.price,
        borderless: v.fields.borderless,
        gelatoProductUid: v.fields.gelatoProductUid,
        printFileUrl: httpsUrl(url as string),
      });
    }
  }
  return map;
}

export async function fetchShopPage(slug: string): Promise<ShopPage | undefined> {
  const entries = await client
    .getEntries<ShopPageSkeleton>({
      content_type: "shopPage",
      "fields.slug": slug,
      limit: 1,
    })
    .catch((error) => ({ items: emptyIfNoContentType(error) }));
  const item = entries.items[0];
  return item ? { title: item.fields.title, slug: item.fields.slug, body: item.fields.body } : undefined;
}
