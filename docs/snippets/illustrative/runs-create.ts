// Illustrative: shows the shape of the call. Replace the placeholders for your project.
// Run an export now (specified; not served yet).

import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const aiGovernanceAuditExporter = k9o.extensions.get("ai-governance-audit-exporter");

try {
  const result = await aiGovernanceAuditExporter.runs.create({
    body: {
      "framework": "SOC2-Type-II",
      "since": "2026-01-01T00:00:00Z",
      "until": "2026-01-01T00:00:00Z",
      "delegateToken": "<delegateToken>"
    },
  });
  console.log(result);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
}
