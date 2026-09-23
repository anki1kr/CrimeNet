import { NodeSDK } from '@opentelemetry/sdk-node';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { Resource } from '@opentelemetry/resources';
import { SEMRESATTRS_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { trace, context, propagation } from '@opentelemetry/api';
import promClient from 'prom-client';
import type { Request, Response, NextFunction } from 'express';

// Setup Prometheus metrics
const register = new promClient.Registry();

// Default Node.js metrics
promClient.collectDefaultMetrics({ register });

// Metrics required by P25
export const metrics = {
  requestLatency: new promClient.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.1, 0.5, 1, 2, 5]
  }),
  queueDepth: new promClient.Gauge({
    name: 'inngest_queue_depth',
    help: 'Number of jobs currently in queue'
  }),
  pipelineStageDuration: new promClient.Histogram({
    name: 'pipeline_stage_duration_seconds',
    help: 'Duration of processing pipeline stages',
    labelNames: ['stage', 'status'],
    buckets: [1, 5, 15, 60, 300]
  }),
  llmLatency: new promClient.Histogram({
    name: 'llm_request_duration_seconds',
    help: 'Latency of LLM requests',
    labelNames: ['model', 'operation']
  }),
  llmCost: new promClient.Counter({
    name: 'llm_cost_usd_total',
    help: 'Total estimated cost of LLM usage in USD',
    labelNames: ['model']
  }),
  llmTokens: new promClient.Counter({
    name: 'llm_tokens_total',
    help: 'Total tokens used by LLMs',
    labelNames: ['model', 'type'] // type: 'prompt' | 'completion'
  }),
  vectorQueryTime: new promClient.Histogram({
    name: 'vector_query_duration_seconds',
    help: 'Duration of Pinecone queries'
  }),
  graphQueryTime: new promClient.Histogram({
    name: 'graph_query_duration_seconds',
    help: 'Duration of Neo4j queries',
    labelNames: ['query_type']
  }),
  ledgerLag: new promClient.Gauge({
    name: 'ledger_sync_lag_seconds',
    help: 'Time difference between last anchored block and current time'
  }),
  auditChainVerificationStatus: new promClient.Gauge({
    name: 'audit_chain_verification_status',
    help: '1 if audit chain is valid, 0 otherwise'
  }),
  reconcilerFailures: new promClient.Counter({
    name: 'reconciler_failures_total',
    help: 'Number of reconciler failures'
  }),
  mfaBypassAttempts: new promClient.Counter({
    name: 'mfa_bypass_attempts_total',
    help: 'Number of detected MFA bypass attempts'
  })
};

Object.values(metrics).forEach(metric => register.registerMetric(metric));

export const telemetrySdk = new NodeSDK({
  resource: new Resource({
    [SEMRESATTRS_SERVICE_NAME]: 'crimenet-server',
  }),
  instrumentations: [
    new HttpInstrumentation(),
    new ExpressInstrumentation(),
  ],
});

// Middleware to track HTTP request metrics and propagate traceparent
export function telemetryMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = process.hrtime();
  
  // Propagate trace context if provided
  const traceparent = req.headers['traceparent'] as string;
  if (traceparent) {
    const extractedCtx = propagation.extract(context.active(), req.headers);
    context.with(extractedCtx, () => {
      res.on('finish', () => {
        const diff = process.hrtime(start);
        const duration = diff[0] + diff[1] / 1e9;
        metrics.requestLatency.observe(
          { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode },
          duration
        );
      });
      next();
    });
  } else {
    res.on('finish', () => {
      const diff = process.hrtime(start);
      const duration = diff[0] + diff[1] / 1e9;
      metrics.requestLatency.observe(
        { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode },
        duration
      );
    });
    next();
  }
}

// Protected /metrics endpoint handler
export async function metricsHandler(req: Request, res: Response) {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
}
