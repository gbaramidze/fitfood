/** Orders that are over: nothing is cooked or delivered for them any more. */
export const FINISHED = ['cancelled', 'completed'];

/** A paid order can be deleted only when it is over, so a client who has paid is never lost by a wrong tap. */
export const canDeleteOrder = (o: { status: string; payment_status: string }) => o.payment_status !== 'paid' || FINISHED.includes(o.status);

/** Order ids from a request, or null when the list is empty, too long or holds anything else. */
export function readOrderIds(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 200) return null;
  if (!input.every(x => typeof x === 'string' && /^FF-[A-Z0-9-]{1,30}$/.test(x))) return null;
  return [...new Set(input as string[])];
}
