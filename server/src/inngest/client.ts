import { Inngest } from 'inngest';

/**
 * Singleton Inngest client.
 *
 * `id` must match the app ID in the Inngest dashboard.
 * All event types are defined in `types.ts` — never here.
 */
export const inngest = new Inngest({ id: 'crimenet' });