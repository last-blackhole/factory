import { init, reactErrorHandler } from "@sentry/react";

declare global {
  // vite.config.ts sets these from the build's environment. Unset locally.
  interface ImportMetaEnv {
    readonly SENTRY_DSN?: string;
    readonly SENTRY_ENVIRONMENT?: string;
    readonly SENTRY_RELEASE?: string;
  }
}

type SentryConfig = {
  dsn?: string | undefined;
  environment?: string | undefined;
  release?: string | undefined;
};

const buildConfig: SentryConfig = {
  dsn: import.meta.env.SENTRY_DSN,
  environment: import.meta.env.SENTRY_ENVIRONMENT,
  release: import.meta.env.SENTRY_RELEASE,
};

// Errors in the browser go to Sentry (ADR 0018, 0053). Without a DSN, nothing
// is sent. Returns whether Sentry was started.
export const initSentry = ({ dsn, environment, release }: SentryConfig = buildConfig) => {
  if (!dsn) return false;
  init({ dsn, environment: environment || "production", release: release || undefined });
  return true;
};

// React 19 reports render errors here, including the ones an error boundary
// (such as TanStack Router's) catches.
const report = reactErrorHandler();
const toSentry = (error: unknown, info: { componentStack?: string | undefined }) =>
  report(error, { componentStack: info.componentStack ?? null });

export const reactErrorHandlers = {
  onUncaughtError: toSentry,
  onCaughtError: toSentry,
  onRecoverableError: toSentry,
};
