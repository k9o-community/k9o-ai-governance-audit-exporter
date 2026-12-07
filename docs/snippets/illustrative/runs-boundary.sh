# Illustrative: shows the shape of the call. Replace the placeholders for your project.

# Retention-boundary report for a run.
curl -X GET "<gateway-url>/@<project-slug>/extensions/ai-governance-audit-exporter/api/runs/<run-id>/boundary" \
  -H "Authorization: Bearer <operator-token>"
