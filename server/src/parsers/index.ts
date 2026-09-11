/**
 * Parsers barrel — import this once (e.g. in app.ts or your Inngest client)
 * to register all available file parsers and expose the `rawChunk` API.
 *
 * Adding a new parser in the future:
 *   1. Create `src/parsers/<type>/chunk-<type>.ts` (implement + self-register)
 *   2. Add a re-export line here.
 *
 * @example
 * ```ts
 * // In app.ts — import once to boot all parsers:
 * import './parsers/index.js';
 *
 * // Anywhere in the codebase — use rawChunk:
 * import { rawChunk } from './parsers/registry.js';
 * const chunks = await rawChunk(buffer, 'application/pdf', { fileName: 'doc.pdf' });
 * ```
 */

// Re-export the public API
export { rawChunk, supportedMimeTypes, registerParser } from './registry.ts';
export type { ParsedChunk, ChunkMetadata, ParserOptions, FileParser, PageText, RawDocument } from './types.ts';

// ─── Parser registrations (order does not matter) ────────────────────────────
// Each import triggers the parser's self-registration into the registry.
import './pdf/chunk-pages.ts';
