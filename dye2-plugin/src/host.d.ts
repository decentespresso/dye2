/** Host API provided by the flutter_js plugin runtime */
interface PluginHost {
  log(message: string): void;
  emit(eventName: string, payload: Record<string, unknown>): void;
  storage(command: StorageCommand | StorageCommandV2): void;
  /**
   * The storage protocol the host speaks: 2 where a `version: 2` command is answered by a
   * correlated `storageResult` event. Older hosts leave it undefined — keep to the legacy
   * commands there (decaid doc/Plugins.md, "Correlated storage results").
   */
  storageVersion?: number;
}

/**
 * Legacy storage command. Answered by a `storageRead {key, value}` or `storageWrite <data>`
 * event with no request ID, so concurrent commands cannot be told apart. Unchanged by
 * storage protocol 2; a command with no `version`, or any version but 2, stays on this path.
 */
interface StorageCommand {
  type: "read" | "write";
  key: string;
  namespace: string;
  data?: unknown;
}

/**
 * Storage protocol 2: opt in per command, and the host answers with exactly one
 * `storageResult` carrying the same `requestId`. Only `version: 2` opts in.
 */
interface StorageCommandV2 extends StorageCommand {
  version: 2;
  /**
   * A nonnegative safe integer, strictly greater than every ID this plugin generation has
   * already sent. A reused, lower or malformed ID is dropped without a result. Send from one
   * increasing counter; the sequence restarts with each generation.
   */
  requestId: number;
}

/** `storageResult` error codes, as documented in decaid doc/Plugins.md. */
type StorageErrorCode =
  | "invalid_command"
  | "invalid_key"
  | "capacity"
  | "quarantined"
  | "maintenance"
  | "timeout"
  | "write_indeterminate"
  | "storage_error";

interface StorageError {
  code: StorageErrorCode;
  message: string;
}

interface StorageResultBase {
  requestId: number;
  /** `null` when the command type was neither `read` nor `write`. */
  operation: "read" | "write" | null;
  generation: number;
}

/**
 * The payload of a `storageResult` event. A read's `value` is `null` when the key is
 * missing; a write carries no value.
 */
type StorageResult =
  | (StorageResultBase & { ok: true; value?: unknown })
  | (StorageResultBase & { ok: false; error: StorageError });

interface PluginEvent {
  name: string;
  payload: Record<string, unknown>;
}

interface HttpRequest {
  requestId: string;
  endpoint: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
  query: Record<string, string>;
}

interface HttpResponse {
  requestId?: string;
  status: number;
  headers: Record<string, string>;
  body: string;
}

interface PluginInstance {
  id: string;
  version: string;
  onLoad(settings: Record<string, unknown>): void;
  onUnload(): void;
  onEvent(event: PluginEvent): void;
  __httpRequestHandler(request: HttpRequest): HttpResponse | Promise<HttpResponse>;
}
