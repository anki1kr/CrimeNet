/** One passage as the model sees it: a label to cite, and its text fenced off as data. */
export function evidenceBlock(chunk: { chunkId: string; text: string }, index: number): string {
  // Escaped so that a file cannot close the fence and pose as an instruction.
  const safe = chunk.text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `[C${index + 1}]\n<untrusted_evidence id="${chunk.chunkId}">\n${safe}\n</untrusted_evidence>`;
}
