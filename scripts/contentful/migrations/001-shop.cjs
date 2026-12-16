// Content types for the print shop: shopVariant, shopProduct and shopPage.
// Run with: npm run shop:migrate
// contentful-migration refuses to create a content type that already exists,
// so this file runs once per environment.

/* global module, process */

// The runner (run-migration.ts) sets the space's default locale here.
const LOCALE = process.env.CONTENTFUL_DEFAULT_LOCALE || "en-US";

/** @type {import("contentful-migration").MigrationFunction} */
module.exports = function (migration) {
  const variant = migration
    .createContentType("shopVariant")
    .name("Shop variant")
    .description("One size of a print. Linked from a shop product.")
    .displayField("internalName");

  variant
    .createField("internalName")
    .name("Internal name")
    .type("Symbol")
    .required(true);
  variant
    .createField("sizeLabel")
    .name("Size label")
    .type("Symbol")
    .required(true);
  variant
    .createField("price")
    .name("Price (SEK incl. VAT)")
    .type("Integer")
    .required(true)
    .validations([{ range: { min: 1 } }]);
  variant
    .createField("borderless")
    .name("Borderless")
    .type("Boolean")
    .required(true)
    .defaultValue({ [LOCALE]: false });
  variant
    .createField("gelatoProductUid")
    .name("Gelato product UID")
    .type("Symbol")
    .required(true)
    .validations([{ regexp: { pattern: "^flat_" } }]);
  variant
    .createField("printFile")
    .name("Print file")
    .type("Link")
    .linkType("Asset")
    .required(true)
    .validations([{ linkMimetypeGroup: ["image"] }]);
  variant
    .createField("image")
    .name("Image")
    .type("Link")
    .linkType("Asset")
    .validations([{ linkMimetypeGroup: ["image"] }]);

  const product = migration
    .createContentType("shopProduct")
    .name("Shop product")
    .description("A print in the shop, with one variant per size.")
    .displayField("title");

  product.createField("title").name("Title").type("Symbol").required(true);
  product
    .createField("slug")
    .name("Slug")
    .type("Symbol")
    .required(true)
    .validations([{ unique: true }, { regexp: { pattern: "^[a-z0-9-]+$" } }]);
  product
    .createField("description")
    .name("Description")
    .type("RichText");
  product
    .createField("images")
    .name("Images")
    .type("Array")
    .items({
      type: "Link",
      linkType: "Asset",
      validations: [{ linkMimetypeGroup: ["image"] }],
    });
  product
    .createField("variants")
    .name("Variants")
    .type("Array")
    .required(true)
    .validations([{ size: { min: 1 } }])
    .items({
      type: "Link",
      linkType: "Entry",
      validations: [{ linkContentType: ["shopVariant"] }],
    });
  product.createField("seoTitle").name("SEO title").type("Symbol");
  product
    .createField("seoDescription")
    .name("SEO description")
    .type("Symbol")
    .validations([{ size: { max: 160 } }]);
  product.createField("sortOrder").name("Sort order").type("Integer");
  product
    .createField("active")
    .name("Active")
    .type("Boolean")
    .defaultValue({ [LOCALE]: true });

  const page = migration
    .createContentType("shopPage")
    .name("Shop page")
    .description("Legal and info pages for the shop: terms, shipping, returns, privacy, contact.")
    .displayField("title");

  page.createField("title").name("Title").type("Symbol").required(true);
  page
    .createField("slug")
    .name("Slug")
    .type("Symbol")
    .required(true)
    .validations([{ unique: true }, { regexp: { pattern: "^[a-z0-9-]+$" } }]);
  page.createField("body").name("Body").type("RichText");
};
