import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const exporter = k9o.extensions.get("ai-governance-audit-exporter");

try {
  // Save the destination bucket and retention window, then list the newest export runs.
  const result = await exporter.settings.configure({
    body: {
      destination: {
        aws_region: "<aws-region>",
        bucket: "<bucket-name>",
        key_prefix: "<key-prefix>",
      },
      retention_window_days: 28,
    },
  });
  console.log(`Configured: ${result.configured}, retention ${result.retention_window_days} days`);
  for (const advisory of result.advisories) console.log(`Advisory: ${advisory}`);

  const page = await exporter.runs.list({ query: { limit: 10 } });
  for (const run of page.runs) {
    console.log(`${run.run_id} ${run.status} ${run.trigger} ${run.started_at}`);
  }
} catch (error) {
  // A refused call, for example AI_GOVERNANCE_AUDIT_EXPORTER_INVALID_REQUEST, rejects. Nothing was stored.
  console.log(`Call refused: ${error instanceof Error ? error.message : error}`);
}
