# Agentic RAG Pipeline Architecture

CrimeNet utilizes a LangGraph-orchestrated natural language pipeline for investigating cases, featuring Corrective RAG (CRAG) grading, Hypothetical Document Embeddings (HyDE), and conversational memory.

## DEVIATION FROM SPEC: Moving Beyond Single-Shot

The original Natural Language Query design utilized a linear, single-shot chain (`server/src/nl-query/cypher-generator.service.ts`). 

**Why we deviated and rebuilt this:**
1. **No Error Recovery:** If the LLM hallucinated invalid Cypher syntax, or if the vector search returned irrelevant case narratives, the single-shot chain would blindly fail or return a confident-looking wrong answer. In a policing tool whose output feeds real investigations, a silent failure on bad context is a critical danger.
2. **No Turn-to-Turn Memory:** Multi-turn investigation (e.g., asking "who else was involved?" referring to a previous result) was impossible because the legacy chain maintained no session state across turns.

The new architecture replaces this with a self-correcting state machine that can grade its own context, rewrite queries, and retry failed database executions.

## Pipeline Stages

The pipeline is orchestrated as a state machine in **`server/src/nl-query/query-graph.service.ts`**. It executes through the following bounded steps:

### 1. Memory Context (`server/src/nl-query/memory.service.ts`)
Queries the mem0 platform for both short-term thread history (recent conversation turns) and distilled long-term facts about the specific case. This context is injected directly into the prompt to enable conversational continuity across multiple queries.

### 2. HyDE Retrieval (`server/src/nl-query/hyde.service.ts`)
Instead of embedding the investigator's raw (often terse) question directly, we first ask an LLM to generate a hypothetical 2-4 sentence case narrative that *would* answer the question, and embed that instead. This dramatically improves vector similarity matching against the actual case documents.

### 3. Corrective RAG Grading (`server/src/nl-query/corrective-rag.service.ts`)
Retrieved Pinecone vectors are graded by the LLM (`CORRECT`, `AMBIGUOUS`, `INCORRECT`). If the context is `AMBIGUOUS`, the orchestrator performs a single, bounded rewrite of the query and retries retrieval. If it's `INCORRECT`, the context is dropped completely rather than misleading the downstream query generation.

### 4. Cypher Generation & Execution Loop (`server/src/nl-query/query-graph.service.ts`)
The LLM generates a read-only Cypher query using the Neo4j schema, memory, and graded context. If the query execution throws a syntax or driver error, the graph dynamically loops back to the generation step—feeding the *exact error message* back to the LLM so it can self-correct, bounded to a maximum of two retries to prevent infinite looping.

## CRITICAL SECURITY INVARIANT: Memory Isolation

Just like the Pinecone namespaces described in [`docs/vector-search-pinecone.md`](./vector-search-pinecone.md), our conversational memory **must not breach the case-level RBAC wall**.

Every mem0 memory call is strictly scoped per `(caseId, userId)` using `runId`+`userId`. **This is a non-negotiable security invariant, not an implementation detail.** If memory is not scoped tightly to the `caseId`, an investigator's conversational context from Case A could illegally bleed into their interactions on Case B.

Always reference the strict scoping helper and its explicit file-header warnings in `server/src/nl-query/memory.service.ts` before modifying any memory logic. Also review [`docs/rbac-policy.md`](./rbac-policy.md) for the overarching access-control model this pipeline respects, and [`docs/posthog-security.md`](./posthog-security.md) for the broader analytics/tracking hardening work.

## Feature Flagging & Rollback Strategy

The new agentic pipeline is gated behind the `RAG_PIPELINE_MODE` environment variable. 

- `RAG_PIPELINE_MODE=agentic`: Executes the new LangGraph pipeline.
- `RAG_PIPELINE_MODE=legacy`: Executes the original single-shot chain.

**Legacy remains the safe default.** If the agentic path misbehaves or experiences upstream latency, this environment variable functions as an instant rollback mechanism. To revert to the single-shot chain, set `RAG_PIPELINE_MODE=legacy` and redeploy — no code change needed.
