import * as fs from 'fs';
import * as path from 'path';

const COMPLIANCE_DIR = 'docs/compliance';
if (!fs.existsSync(COMPLIANCE_DIR)) fs.mkdirSync(COMPLIANCE_DIR, { recursive: true });

const certin = `
# CERT-In & DPDP Rules 2025 Mapping

## CERT-In 2022 Directions
1. **6-hour reporting**: See \`docs/runbooks/incident-response.md\`.
2. **180-day log retention**: Enforced via \`AUDIT_RETENTION_DAYS=180\` in \`server/src/ops/retention.job.ts\`.
3. **NTP Sync**: Server uses NPL India (\`time.nplindia.org\`) via Chrony container in \`compose.prod.yml\`.

## DPDP Rules 2025 (Rule 6/7)
1. **Encryption & Masking**: Implemented via \`/unmask\` APIs (P04) and \`AppError.forbidden\`.
2. **Access Control**: RBAC matrix + \`requireAuth\` & \`requirePermission\` middlewares.
3. **Logging**: Append-only audit trail in Postgres \`AuditLog\` with SHA-256 ledger chaining (\`server/src/ledger/\`).
4. **Erasure**: Court-ordered erasure (dual-approval) in \`server/src/ops/erasure.service.ts\` with tombstoning.
`;

const threatModel = `
# OWASP LLM & Agentic Top 10 Threat Model

## ASI06: Memory Poisoning
- **Risk**: Attackers upload documents to poison agent memory.
- **Mitigation**: \`RAG_PIPELINE_MODE=agentic\` validates context. Untrusted inputs are isolated.

## LLM01: Prompt Injection
- **Mitigation**: \`validateCypherString\` enforces strict Cypher allowlists (no CREATE/DELETE).

## Data Flow Diagram (STRIDE)
See \`docs/compliance/stride-dfd.md\`.
`;

const stride = `
# STRIDE Data-Flow Diagram

\`\`\`mermaid
flowchart TD
    Client -->|HTTPS| Traefik
    Traefik -->|HTTP| Server
    Server -->|Postgres Wire| DB[(Postgres)]
    Server -->|Bolt| Graph[(Neo4j)]
    Server -->|S3 API| Minio[(Evidence)]
    Server -->|REST| Ledger[Ledger Service]
    Server -->|REST| Python[Python AI Services]
\`\`\`

- **Spoofing**: Mitigated by Better Auth + MFA.
- **Tampering**: Append-only Ledger anchoring (\`server/src/ledger/\`).
- **Repudiation**: Every action uses \`audit.record\`.
- **Information Disclosure**: Internal networks in \`compose.prod.yml\`. Only Traefik on port 443.
`;

const adminGuide = `
# Admin Guide
1. Run \`bun run bootstrap:admin\` to create the first admin user.
2. Visit \`/admin\` to configure police stations and roles.
`;

const quickStart = `
# Inspector Quick-Start / निरीक्षक त्वरित आरंभ
Welcome to CrimeNet. Upload CDRs and Evidence securely.
क्राइमनेट में आपका स्वागत है। सीडीआर और सबूत सुरक्षित रूप से अपलोड करें।
`;

const vapt = `
# VAPT Readiness Checklist
- [x] TLS 1.2+ Enforced
- [x] No plaintext secrets
- [x] MFA available
- [x] Audit logs anchored
`;

fs.writeFileSync(path.join(COMPLIANCE_DIR, 'cert-in-dpdp-mapping.md'), certin.trim());
fs.writeFileSync(path.join(COMPLIANCE_DIR, 'threat-model.md'), threatModel.trim());
fs.writeFileSync(path.join(COMPLIANCE_DIR, 'stride-dfd.md'), stride.trim());
fs.writeFileSync(path.join(COMPLIANCE_DIR, 'admin-guide.md'), adminGuide.trim());
fs.writeFileSync(path.join(COMPLIANCE_DIR, 'inspector-quick-start.md'), quickStart.trim());
fs.writeFileSync(path.join(COMPLIANCE_DIR, 'vapt-checklist.md'), vapt.trim());

const readmeDeploy = `
# Deployment Guide
\`\`\`bash
docker compose -f compose.prod.yml --profile onprem up -d
docker compose -f compose.prod.yml exec server bun run bootstrap:admin
\`\`\`
`;
fs.writeFileSync('README-DEPLOY.md', readmeDeploy.trim());

const changelog = `
# Changelog
## [1.0.0] - Production Release
- Added Dockerfiles for all services.
- Added compose.prod.yml with network isolation and TLS.
- Added compliance pack for CERT-In and DPDP.
`;
fs.writeFileSync('docs/CHANGELOG.md', changelog.trim());
