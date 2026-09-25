# CrimeNet

## Running Locally

To run the CrimeNet application locally, you will need to set up the environment variables for both the server and the client.

### Server Environment Setup
Copy \`server/.env.example\` to \`server/.env\` and fill in the required values:

*   **Database:** \`DATABASE_URL\` (Postgres connection string)
*   **Authentication (Better Auth):** \`BETTER_AUTH_SECRET\`, \`BETTER_AUTH_URL\`
*   **Google OAuth:** \`GOOGLE_CLIENT_ID\`, \`GOOGLE_CLIENT_SECRET\`, \`ALLOWED_GOOGLE_WORKSPACE_DOMAIN\`
*   **Pinecone (Vector Search & Face Search):** \`PINECONE_API_KEY\`, \`PINECONE_INDEX_NAME\`, \`PINECONE_FACE_INDEX_NAME\`
*   **Microservices:** \`FACE_RECOGNITION_SERVICE_URL\` (default: http://localhost:8001), \`NER_SERVICE_URL\` (default: http://localhost:8000)
*   **OpenAI:** \`OPENAI_API_KEY\`
*   **Storage (S3 / R2 / MinIO):** \`S3_ENDPOINT\`, \`S3_REGION\`, \`S3_ACCESS_KEY_ID\`, \`S3_SECRET_ACCESS_KEY\`, \`S3_BUCKET\`
*   **Server Config:** \`PORT\` (default: 4000), \`CLIENT_URL\`, \`GATEWAY_SECRET_TOKEN\`
*   **Neo4j (Graph Database):** \`NEO4J_URI\`, \`NEO4J_USER\`, \`NEO4J_PASSWORD\`
*   **Agentic Pipeline (nl-query):**
    *   \`LLM_MAX_RETRIES\`, \`LLM_TIMEOUT_MS\`
    *   \`RAG_PIPELINE_MODE\` (set to \`agentic\` to use the new LangGraph pipeline, or \`legacy\` for single-shot)
    *   \`MEM0_API_KEY\` (Conversational memory)

### Client Environment Setup
Copy \`client/.env.example\` to \`client/.env.local\` and fill in the required values:

*   \`NEXT_PUBLIC_APP_URL\` (used for auth get-session base URL)
*   \`NEXT_PUBLIC_API_BASE_URL\` (prefix for client API hooks)
*   \`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY\` (for geospatial map views)
*   \`BACKEND_URL\` (used server-side in \`next.config.ts\`)

### Python Microservices
The \`face-recognition-service\` and \`ner-service\` (multilingual extraction) require their own Python environments.
The \`ner-service\` requires downloading the AI4Bharat IndicNER model on first run.

Once environment variables are configured, you can start the application cluster using:
\`\`\`bash
docker-compose up
\`\`\`
