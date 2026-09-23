# Queue Stuck (Inngest)

If Grafana shows `inngest_queue_depth` growing endlessly:

1. Check Inngest Dev Server logs (or Cloud dashboard).
2. Look for `pipeline_stage_duration_seconds` spikes.
3. If LLM is timing out, the jobs will retry indefinitely with exponential backoff.
4. Scale up the worker count by increasing `concurrency` on the heavily loaded Inngest functions (e.g. `processEvidence`).
