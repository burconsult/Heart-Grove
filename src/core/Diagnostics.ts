export type DiagnosticKind =
  | 'boot_error'
  | 'runtime_error'
  | 'unhandled_rejection'
  | 'performance';

export interface DiagnosticReport {
  kind: DiagnosticKind;
  message: string;
  stack?: string;
  metadata?: Record<string, string | number | boolean>;
}

const REPORT_ENDPOINT = '/api/telemetry';
const MAX_MESSAGE_LENGTH = 500;
const MAX_STACK_LENGTH = 2400;
let installed = false;

export function installRuntimeDiagnostics(): void {
  if (installed) {
    return;
  }
  installed = true;

  window.addEventListener('error', (event) => {
    reportDiagnostic({
      kind: 'runtime_error',
      message: event.message || 'Unknown runtime error',
      stack: event.error instanceof Error ? event.error.stack : undefined,
      metadata: {
        source: safeSource(event.filename),
        line: event.lineno,
        column: event.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const error = toError(event.reason);
    reportDiagnostic({
      kind: 'unhandled_rejection',
      message: error.message,
      stack: error.stack,
    });
  });
}

export function reportDiagnostic(report: DiagnosticReport): void {
  const payload = {
    ...report,
    message: report.message.slice(0, MAX_MESSAGE_LENGTH),
    stack: report.stack?.slice(0, MAX_STACK_LENGTH),
    path: window.location.pathname,
    world: new URL(window.location.href).searchParams.get('world') ?? 'valley',
    release: import.meta.env.VITE_VERCEL_GIT_COMMIT_SHA ?? 'development',
    userAgent: navigator.userAgent.slice(0, 300),
    occurredAt: new Date().toISOString(),
  };

  if (isLocalHost()) {
    console.warn('[Heart Grove diagnostic]', payload);
    return;
  }

  try {
    void fetch(REPORT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Diagnostics must never affect gameplay.
  }
}

export function describeError(value: unknown): Error {
  return toError(value);
}

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  return new Error(typeof value === 'string' ? value : 'Unknown error');
}

function isLocalHost(): boolean {
  return ['127.0.0.1', 'localhost', '::1'].includes(window.location.hostname);
}

function safeSource(value: string): string {
  if (!value) {
    return 'unknown';
  }
  try {
    const url = new URL(value, window.location.href);
    return url.origin === window.location.origin
      ? url.pathname
      : url.hostname;
  } catch {
    return 'unknown';
  }
}
