# Deployment Topologies

This document outlines the various deployment topologies supported by CrimeNet, ensuring it can operate in a wide range of environments from cloud development to fully air-gapped on-premise installations.

## A. Cloud Dev (OpenAI + Pinecone)
This topology is intended for rapid development and testing using managed cloud services.
- **LLM**: OpenAI (`gpt-4o-mini`, `gpt-4o`) via `https://api.openai.com/v1`.
- **Vector Database**: Pinecone managed service.
- **Graph Database**: Neo4j Community (Docker).
- **Relational DB**: Postgres 15 (Docker).
- **Environment**:
  - `EGRESS_MODE=open`
  - `LLM_API_KEY=<openai-key>`
  - `VECTOR_STORE=pinecone`
  - `PINECONE_API_KEY=<pinecone-key>`

## B. India-Hosted VPC (Restricted Egress)
This topology uses managed services but restricts outbound connections to specific allowlisted providers, ensuring data stays within permitted boundaries.
- **LLM**: Azure OpenAI or local LLM hosted within the India region.
- **Vector Database**: `pgvector` or local Qdrant within the VPC. Pinecone does not have an India region natively available for all tiers, so local hosting is preferred.
- **Storage**: AWS S3 (ap-south-1) or Cloudflare R2.
- **Environment**:
  - `EGRESS_MODE=restricted`
  - `VECTOR_STORE=pgvector`
  - `LLM_BASE_URL=<india-region-endpoint>`
  - `EXTERNAL_PROVIDER_ALLOWED_CLASSIFICATIONS=ROUTINE`

## C. On-Premise / Air-Gapped (Fully Isolated)
This topology is designed for government deployments handling sensitive case data where zero internet egress is permitted. All services run locally on physical hardware or a tightly controlled private cloud.
- **LLM / Embeddings**: vLLM or Ollama serving open weights (e.g., Llama-3, bge-m3) on local GPUs.
- **Vector Database**: `pgvector` inside the Postgres container.
- **Storage**: MinIO (S3-compatible).
- **Timestamp Authority**: Local TSA or RFC 3161 compliant local service.
- **Environment**:
  - `EGRESS_MODE=airgapped`
  - `VECTOR_STORE=pgvector`
  - `LLM_BASE_URL=http://<local-vllm>:8000/v1`
  - `EMBEDDING_BASE_URL=http://<local-vllm>:8000/v1`
  - `S3_ENDPOINT=http://<local-minio>:9000`

### CERT-In Compliance Checklist (For Topologies B & C)
- [ ] **ICT Logs**: Must be kept for a rolling 180 days within Indian jurisdiction.
- [ ] **Time Synchronization**: Clocks must be synced to NIC or NPL time servers (NTP) to ensure timestamp integrity.
- [ ] **Egress Control**: Run the application self-check at startup to ensure no external dependencies are inadvertently active. Ensure `EGRESS_MODE=airgapped` or `restricted`.

### Hardware Sizing Hints (Air-Gapped)
- **Database**: 16 Core CPU, 64GB RAM, SSD (NVMe preferred for fast vector search).
- **LLM/Embeddings Node**: 2x NVIDIA A100 (80GB) or equivalent for running 70B models and embedding models with high throughput.
- **Application Servers**: 8 Core CPU, 16GB RAM for Bun + Express services.
