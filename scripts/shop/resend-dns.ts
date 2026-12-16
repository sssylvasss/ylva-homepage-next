// Prints the DNS records Resend needs for ylvalandofflindberg.com, as Netlify API
// commands (Netlify's DNS UI rejects names with underscores such as resend._domainkey).
//
// Usage:
//   npm run shop:resend-dns              show records for the domain if it is in Resend
//   npm run shop:resend-dns -- --create  add the domain to Resend (EU region) first
//
// Needs RESEND_API_KEY in .env.local. The Netlify commands use $NETLIFY_AUTH_TOKEN and
// $NETLIFY_ZONE_ID placeholders; the token is never read or printed by this script.
import path from "node:path";
import { Resend } from "resend";

const DOMAIN = "ylvalandofflindberg.com";
const CREATE = process.argv.includes("--create");

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.resolve(import.meta.dirname, "../..", file));
  } catch {
    // Missing file is fine
  }
}

async function main() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Missing RESEND_API_KEY. Add it to .env.local.");
  const resend = new Resend(key);

  const list = await resend.domains.list();
  if (list.error) throw new Error(`Resend: ${list.error.message}`);
  let domain = list.data?.data.find((d) => d.name === DOMAIN);

  if (!domain && !CREATE) {
    console.log(`${DOMAIN} is not in Resend yet. Run again with --create to add it.`);
    return;
  }
  if (!domain) {
    const created = await resend.domains.create({ name: DOMAIN, region: "eu-west-1" });
    if (created.error) throw new Error(`Resend: ${created.error.message}`);
    console.log(`Added ${DOMAIN} to Resend (EU region).`);
    domain = created.data!;
  }

  const full = await resend.domains.get(domain.id);
  if (full.error) throw new Error(`Resend: ${full.error.message}`);
  // Not every record kind has a priority (only MX uses it)
  const records = (full.data!.records ?? []).map((r) => ({
    ...r,
    priority: "priority" in r ? (r.priority as number | undefined) : undefined,
  }));

  console.log(`\nDomain status in Resend: ${full.data!.status}\n`);
  console.log("Records:");
  for (const r of records) {
    const host = r.name ? `${r.name}.${DOMAIN}` : DOMAIN;
    console.log(`  ${r.type.padEnd(5)} ${host}  ${r.value}${r.priority !== undefined ? `  (priority ${r.priority})` : ""}  [${r.status}]`);
  }

  console.log(`
Netlify API commands. First find the zone id:
  curl -s -H "Authorization: Bearer $NETLIFY_AUTH_TOKEN" https://api.netlify.com/api/v1/dns_zones | grep -o '"id":"[^"]*","name":"${DOMAIN}"'
  export NETLIFY_ZONE_ID=<the id>
Then add each record:`);
  for (const r of records) {
    const body: Record<string, unknown> = {
      type: r.type,
      hostname: r.name ? `${r.name}.${DOMAIN}` : DOMAIN,
      value: r.value,
      ttl: 3600,
    };
    if (r.priority !== undefined) body.priority = r.priority;
    console.log(
      `  curl -s -X POST -H "Authorization: Bearer $NETLIFY_AUTH_TOKEN" -H "Content-Type: application/json" ` +
        `https://api.netlify.com/api/v1/dns_zones/$NETLIFY_ZONE_ID/dns_records -d '${JSON.stringify(body)}'`
    );
  }
  console.log(`\nWhen the records are in place, click Verify in Resend (or wait; it checks on its own).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
