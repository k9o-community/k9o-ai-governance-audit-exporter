# AI Governance Audit Exporter

The AI Governance Audit Exporter (slug `ai-governance-audit-exporter`) turns a project's own Warden decision records into framework-mapped evidence packets for AI-governance review: EU AI Act Article 12 and 14 and ISO/IEC 42001 Annex A, as a citation index. Packets are written to your own S3-compatible bucket, and the extension keeps no copy of a packet. It calls no external API and needs no external credential other than the one that signs writes to your bucket.

## Contents

1. [Quick start](#1-quick-start)
2. [What it does and does not do](#2-what-it-does-and-does-not-do)
3. [Requirements](#3-requirements)
4. [Install and configure](#4-install-and-configure)
5. [Troubleshooting](#5-troubleshooting)
6. [What it stores and where it sends data](#6-what-it-stores-and-where-it-sends-data)
7. [Limits](#7-limits)
8. [Placeholders](#8-placeholders)
9. [Where to go next](#9-where-to-go-next)

## 1. Quick start

1. Install the extension in your project ([section 4](#4-install-and-configure)).
2. Bind the credential for the role `ai-governance-destination` (shape `aws_sigv4`) to the install. It signs the writes to your bucket.
3. Install the client: `npm install @k9o/core`.

Call the extension through its handle. This example saves the destination bucket and retention window, then lists the newest export runs, and prints the refusal when a call is refused. The calls need an operator token with the role `PROJECT_ADMIN`. A handle method sends one request to the extension's declared route, with the caller's credential, and the gateway admits operator sessions only.

`snippets/illustrative/quick-start.ts`

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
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
```

The same calls with `curl`:

`snippets/illustrative/quick-start.sh`

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```sh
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
```

The call returns `configured`, `retention_window_days` and `advisories`; the list returns `runs`, newest first, each with `run_id`, `status` (`running`, `completed`, `failed` or `skipped`), `trigger` (`on_demand` or `scheduled`), `framework`, `since`, `until`, `started_at`, `completed_at`, `bucket`, `object_keys`, `etags`, `convenience_hash`, `error_code` and `error_message`. The handle methods are declared per operation: `settings.get`, `settings.configure`, `runs.list`, `runs.get` and `runs.boundary` (operations `settings_get`, `configure_create`, `runs_list`, `runs_get` and `runs_boundary_get`). More files are in [snippets/](snippets/).

## 2. What it does and does not do

It does:

- Store your destination configuration: AWS region, bucket, key prefix and an optional S3-compatible endpoint, all non-secret, plus a retention window. A bucket credential is refused at configure time.
- Record, per export run, the run's status, object keys, ETags and a retention-boundary report that says which part of the requested period is covered.
- State what happened and under which versions. A packet never says that you are compliant: it has no framework verdict, no pass or fail and no score.
- Offer three feature flags, all project-scoped: `enable_scheduled_export` (default off), `enable_iso42001_mapping` (default on) and `enable_attestation_inclusion` (default on).
- Serve five routes under `<gateway-url>/@<project-slug>/extensions/ai-governance-audit-exporter/api`, each needing an operator token with the role `PROJECT_ADMIN`:

| Route | Handle method | Purpose |
|---|---|---|
| `GET /settings` | `settings.get` | Read the destination configuration and retention window (non-secret). |
| `POST /configure` | `settings.configure` | Save the destination, retention window and optional scheduled export. |
| `GET /runs` | `runs.list` | List export runs, newest first. |
| `GET /runs/{run_id}` | `runs.get` | Read one run's status. |
| `GET /runs/{run_id}/boundary` | `runs.boundary` | Read the retention-boundary report for one run. |

It does not:

- Hold a bucket credential. The write to your bucket is handed to the platform's authenticated send under the role `ai-governance-destination` (shape `aws_sigv4`), and the platform signs it. Without a sender the write refuses with `AI_GOVERNANCE_AUDIT_EXPORTER_CREDENTIAL_BROKER_UNAVAILABLE` and no request is made.
- Keep exported packets. Its tables hold run metadata, object keys, ETags, hashes, boundary reports and packet-manifest sidecars only.
- Serve `POST /runs` from its function. The route is described in the OpenAPI file, and is not declared as an external endpoint.

## 3. Requirements

| Need | Detail |
|---|---|
| Destination | An S3-compatible bucket you own. Region, bucket name (3 to 63 characters, lowercase letters, digits, dots and hyphens) and key prefix (lowercase letters, digits, `_`, `/`, `.` and `-`, up to 1024 bytes, no empty, `.` or `..` segments) are validated. |
| Credential role | `ai-governance-destination`, shape `aws_sigv4`, bound on the platform. |
| Permissions | `tables` create and schema on the extension's own schema, and `compliance_bundle` export (a declaration that authorises nothing by itself; the authority is a short-lived delegate token minted by an operator). |
| Operator token | The role `PROJECT_ADMIN` for every route. |
| Packages | `@k9o/core`, the client the Quick start example imports. |

## 4. Install and configure

The extension owns four tables in its own schema: `ai_governance_settings`, `ai_governance_export_runs`, `ai_governance_packet_manifests` and `ai_governance_boundary_reports`.

| Setting | Type | Default | Range | Effect |
|---|---|---|---|---|
| Destination (`destination`) | object | required | `aws_region`, `bucket` and `key_prefix` required; `endpoint` optional (https origin, no path; omit for AWS S3) | Where packets are written. A bucket credential is refused. |
| Retention window (`retention_window_days`) | whole number of days | 28 | 28 to 3650 | The window every retention-boundary report states. It is a configured value, not read from the platform. |
| Scheduled export (`scheduled`) | object | none | `framework` (required) and `period_days` (required, 1 to 3650) | The framework and period of a scheduled export. Runs only while `enable_scheduled_export` is on. |
| `enable_scheduled_export` | on or off, project-scoped | off | on, off | Run a scheduled export over the configured period. |
| `enable_iso42001_mapping` | on or off, project-scoped | on | on, off | Include the ISO/IEC 42001 Annex A mapping next to the EU AI Act Article 12 mapping. Off exports EU AI Act evidence only. |
| `enable_attestation_inclusion` | on or off, project-scoped | on | on, off | Include the attestation-ledger records (retention increases, calibration acceptance, policy-version adoption). Off exports decision records only. |

`framework` is one of `SOC2-Type-II`, `ISO-27001`, `HIPAA`, `PCI-DSS`, `GDPR-Art-32` and `FedRAMP-Moderate`, and is never defaulted. Save the destination, retention window and scheduled export with `POST /configure` (`exporter.settings.configure`).

## 5. Troubleshooting

| You see | Cause | Fix |
|---|---|---|
| `412` `AI_GOVERNANCE_AUDIT_EXPORTER_NOT_INSTALLED` | The extension is not installed in the project. | Install it in the Console. |
| `412` `AI_GOVERNANCE_AUDIT_EXPORTER_NOT_CONFIGURED` | No destination is configured. | Call `POST /configure` with a destination. |
| `400` `AI_GOVERNANCE_AUDIT_EXPORTER_INVALID_REQUEST` | The body is not a JSON object, a field is out of range, or a bucket credential was submitted. | Correct the field. A credential is never stored. |
| `502` `AI_GOVERNANCE_AUDIT_EXPORTER_BUNDLE_FETCH_FAILED` | The platform bundle fetch failed. | Check the delegate token and the requested period, then run again. |
| `502` `AI_GOVERNANCE_AUDIT_EXPORTER_DESTINATION_PUSH_FAILED` | A write to your bucket failed. A run that fails part way leaves no `manifest.json`. | Check the bucket, the key prefix and the bound credential. |
| `503` `AI_GOVERNANCE_AUDIT_EXPORTER_CREDENTIAL_BROKER_UNAVAILABLE` | The platform's authenticated send is not available to the extension. No request was made. | Bind the `ai-governance-destination` credential. |
| `404` on `/runs/{run_id}` or `/runs/{run_id}/boundary` | No such run. | List runs and use a `run_id` from the list. |

Messages carry no secret.

## 6. What it stores and where it sends data

**Stores**, in four tables of your project: `ai_governance_settings` (the non-secret destination, retention window and scheduled export), `ai_governance_export_runs` (run status, object keys, ETags, a SHA-256 convenience hash of `packet.json`, error code and message), `ai_governance_packet_manifests` (the packet-manifest sidecar) and `ai_governance_boundary_reports` (the retention-boundary report). It stores no bucket credential and no packet.

**Sends**: packet objects (`packet.json`, optionally `attestation-ledger.json`, and `manifest.json` last) to your own S3-compatible bucket, through the platform's authenticated send. The host is the endpoint you configure, or the AWS S3 host for your region when no endpoint is set; allow-list it if your deployment restricts outbound traffic. The extension's code calls no other host and no vendor API.

## 7. Limits

| Limit | Value |
|---|---|
| Retention window | 28 to 3650 days; default 28 |
| Scheduled period | 1 to 3650 days |
| Run list | `limit` 1 to 500; default 50 |
| Bucket name | 3 to 63 characters |
| Key prefix | up to 1024 bytes |
| Packet retention by the extension | none; no copy is kept |

## 8. Placeholders

| Placeholder | Meaning | Where to find it |
|---|---|---|
| `<gateway-url>`, `<project-slug>` | The project's gateway URL and slug. | Given by the platform for your project. |
| `<org-slug>` | The slug of your organization. | Given by the platform for your project. |
| `K9O_API_KEY` | An API key of your project, read from the environment variable of that name. | Given by the platform for your project. |
| `<operator-token>` | An operator token with the role `PROJECT_ADMIN`. | Issued in the Console. |
| `<aws-region>` | The region of your bucket, for example `eu-west-1`. | Your bucket's provider. |
| `<bucket-name>` | The name of your bucket. | Your bucket's provider. |
| `<key-prefix>` | The key prefix packets are written under. | You choose it. |

## 9. Where to go next

- [Snippets](snippets/): the code files the page quotes.
- Tests: from the repository root run `bun test`; `bun run typecheck` runs the TypeScript check.
