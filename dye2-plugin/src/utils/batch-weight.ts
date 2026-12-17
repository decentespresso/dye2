/**
 * Lowers the selected bean batch's weightRemaining when a shot is stored (dye2#53).
 * Plugin runtime (no DOM); the fetch-like is injected so node tests can drive it.
 */
type FetchLike = (
  url: string,
  init?: Record<string, any>
) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

const handled = new Set<string>();
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Resolves true when a batch was written. */
export async function decrementBatchForShot(fetchFn: FetchLike, base: string, shotId: unknown, now: number = Date.now()): Promise<boolean> {
  if (typeof shotId !== "string" || !shotId || handled.has(shotId)) return false;
  // Older hosts send shotStored for each de1app history import; those never drew from a bag.
  if (shotId.startsWith("de1app-")) return false;
  handled.add(shotId);
  const sr = await fetchFn(`${base}/shots/${encodeURIComponent(shotId)}`);
  if (!sr.ok) return false;
  const shot = await sr.json();
  const ctx = (shot && shot.workflow && shot.workflow.context) || {};
  const batchId = ctx.beanBatchId;
  if (!batchId) return false;
  const dose = (shot.annotations && shot.annotations.actualDoseWeight) ?? ctx.targetDoseWeight;
  if (typeof dose !== "number" || !(dose > 0)) return false;
  // ponytail: imports and restores fire shotStored too; a 15-minute age window is the guard.
  // Upgrade path: a host flag on the event.
  const age = now - Date.parse(shot.timestamp);
  if (!(age < 15 * 60 * 1000)) return false;
  const br = await fetchFn(`${base}/bean-batches/${encodeURIComponent(batchId)}`);
  if (br.status === 404) return false;
  if (!br.ok) throw new Error(`HTTP ${br.status} reading batch`);
  const batch = await br.json();
  const cur = batch && (batch.weightRemaining ?? batch.weight);
  if (typeof cur !== "number") return false;
  // ponytail: read-then-write, a concurrent edit of the batch in between is lost.
  const pr = await fetchFn(`${base}/bean-batches/${encodeURIComponent(batchId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ weightRemaining: Math.max(0, round1(cur - dose)) }),
  });
  if (!pr.ok) throw new Error(`HTTP ${pr.status} writing batch`);
  return true;
}
