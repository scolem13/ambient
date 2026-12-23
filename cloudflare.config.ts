// The Ambient Generator on Cloudflare: an assets-only Worker serving site/ at ambient.seancoleman.org.
// Deploy: node scripts/stamp.mjs && cf deploy ./site   (site/_headers keeps every file re-checked by browsers; the service worker keeps it offline)
export default {
  worker: {
    name: "ambient",
    compatibilityDate: "2026-12-01",
    domains: ["ambient.seancoleman.org"],
  },
};
