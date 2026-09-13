# Ethics, Privacy, and Governance

CrimeNet is designed as a secure, privacy-first intelligence platform.

## Synthetic Facial Data
For all demonstration and synthetic dataset generation purposes, we STRICTLY use **AI-generated synthetic faces** (e.g., generated via Stable Diffusion or sourced from "This Person Does Not Exist"). 

**NO REAL INDIVIDUAL'S LIKENESS IS USED.**
This ensures that the entity resolution and face-matching algorithms can be reliably tested without inadvertently scraping, storing, or processing the biometric data of real, unwitting individuals. 

## Case Relevancy and PII Redaction
CrimeNet includes an automated privacy pass in its ingestion pipeline. If a natural language processing model extracts an entity (e.g., a bystander name) from an FIR, and that entity does not syntactically or semantically match any known case suspects, a K-anonymity redaction algorithm obscures the identity (e.g. `Redacted-Civilian-a4b1`). This prevents mass surveillance dragnet scenarios while preserving the structural validity of the intelligence graph.
