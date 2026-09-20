# CrimeNet Architecture

Below is the real data flow architecture for CrimeNet:

```mermaid
graph TD
    Client[Next.js Client] -->|API Requests| Server[Bun / Express Server]
    Server -->|Writes| Postgres[(PostgreSQL)]
    Server -->|Graph Queries| Neo4j[(Neo4j)]
    Server -->|Vector Search| Pinecone[(Pinecone)]
    Server -->|Object Storage| R2[(Cloudflare R2)]
    
    Server -->|OCR / Parsing| Inngest[Inngest Background Jobs]
    Inngest -->|NER Tasks| NERService[Python NER Service]
    Inngest -->|Face Matching| FaceService[Python Face Service]
    Inngest -->|Ledger Anchors| Ledger[Ledger Hash Chain]
```
