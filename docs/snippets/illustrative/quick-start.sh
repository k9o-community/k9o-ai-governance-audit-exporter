# Illustrative: shows the shape of the call. Replace the placeholders for your project.
# Save the destination bucket and retention window, then list the newest export runs.
# Needs an operator token with the PROJECT_ADMIN role.
curl -X POST "<gateway-url>/@<project-slug>/extensions/ai-governance-audit-exporter/api/configure" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json" \
  -d '{"destination": {"aws_region": "<aws-region>", "bucket": "<bucket-name>", "key_prefix": "<key-prefix>"}, "retention_window_days": 28}'

curl -X GET "<gateway-url>/@<project-slug>/extensions/ai-governance-audit-exporter/api/runs?limit=10" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json"
