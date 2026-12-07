// Illustrative: shows the shape of the call. Replace the placeholders for your project.
// Retention-boundary report for a run.

import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const aiGovernanceAuditExporter = k9o.extensions.get("ai-governance-audit-exporter");

try {
  const result = await aiGovernanceAuditExporter.runs.boundary({
    runId: "<run-id>",
  });
  console.log(result);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
}
