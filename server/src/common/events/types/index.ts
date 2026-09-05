/**
 * Domain event payload.
 * Event name: `{source}.{operation}` e.g. `businesses.http.create`, `business.credentials.created`.
 *
 * HTTP ops come from the interceptor. Domain ops are emitted manually via EventService.emitEntity.
 */
export type EventPayload = {
  entity?: unknown;
  entityId?: string;
  operation: string;
  source: string;
  tableName?: string;
  timestamp: Date;
  oldEntity?: unknown;
  data?: Record<string, unknown>;
};

export type EmitEntityInput = {
  source: string;
  operation: string;
  entity?: unknown;
  entityId?: string;
  tableName?: string;
  oldEntity?: unknown;
  data?: Record<string, unknown>;
};

/**
 * Module registration — HTTP interceptor watches `endpoint`; domain events are manual.
 *
 * @example
 * DomainEventRegistry.register({
 *   module: "businesses",
 *   events: {
 *     endpoint: "/api/businesses",
 *     source: "business",
 *     operations: ["credentials.created"],
 *   },
 * });
 */
export type DomainEventRegistration = {
  module: string;
  events: {
    /** Path prefix(es) watched by the HTTP interceptor. */
    endpoint: string | string[];
    /** Defaults to mutating methods. */
    methods?: string[];
    /**
     * Entity source for manual `{source}.{operation}` emits.
     * Default: singular of module (`businesses` → `business`).
     */
    source?: string;
    /** Attached to payloads. Default: module name. */
    tableName?: string;
    /**
     * Allowed operations (http.* + any custom manual ops).
     * Default: http.create|update|delete|action only.
     */
    operations?: string[];
  };
};

/** Normalized internal rule (after register). */
export type DomainEventRule = {
  module: string;
  endpoints: string[];
  methods: string[];
  sources: string[];
  operations: string[];
  tableName?: string;
};
