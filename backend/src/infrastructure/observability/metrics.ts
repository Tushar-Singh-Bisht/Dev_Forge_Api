export interface RouteMetric {
  requests: number;
  errors: number;
  totalDurationMs: number;
  maxDurationMs: number;
}

export class MetricsRegistry {
  private readonly startedAt = Date.now();
  private totalRequests = 0;
  private totalErrors = 0;
  private readonly routes = new Map<string, RouteMetric>();

  recordRequest(method: string, routeKey: string, statusCode: number, durationMs: number): void {
    this.totalRequests += 1;
    const isError = statusCode >= 500;
    if (isError) {
      this.totalErrors += 1;
    }

    const key = `${method.toUpperCase()} ${routeKey}`;
    const existing = this.routes.get(key) ?? {
      requests: 0,
      errors: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
    };

    existing.requests += 1;
    if (isError) existing.errors += 1;
    existing.totalDurationMs += durationMs;
    if (durationMs > existing.maxDurationMs) existing.maxDurationMs = durationMs;

    this.routes.set(key, existing);
  }

  getSnapshot() {
    const byRoute: Record<string, RouteMetric & { avgDurationMs: number }> = {};
    for (const [k, v] of this.routes.entries()) {
      byRoute[k] = {
        ...v,
        avgDurationMs: v.requests > 0 ? Number((v.totalDurationMs / v.requests).toFixed(2)) : 0,
      };
    }

    return {
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      totalRequests: this.totalRequests,
      totalErrors: this.totalErrors,
      memoryRssMb: Number((process.memoryUsage().rss / 1_048_576).toFixed(2)),
      routes: byRoute,
    };
  }

  toPrometheusText(): string {
    const snap = this.getSnapshot();
    const lines = [
      '# HELP devforge_uptime_seconds Process uptime in seconds',
      '# TYPE devforge_uptime_seconds gauge',
      `devforge_uptime_seconds ${snap.uptimeSeconds}`,
      '# HELP devforge_http_requests_total Total HTTP requests processed',
      '# TYPE devforge_http_requests_total counter',
      `devforge_http_requests_total ${snap.totalRequests}`,
      '# HELP devforge_http_server_errors_total Total HTTP 5xx responses',
      '# TYPE devforge_http_server_errors_total counter',
      `devforge_http_server_errors_total ${snap.totalErrors}`,
      '# HELP devforge_process_rss_megabytes Process resident set size in MB',
      '# TYPE devforge_process_rss_megabytes gauge',
      `devforge_process_rss_megabytes ${snap.memoryRssMb}`,
    ];
    return `${lines.join('\n')}\n`;
  }
}
