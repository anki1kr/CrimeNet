
export async function rejectCandidate(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const user = getSessionUser(req);
  const decisionReason = req.body.reason || 'Manually rejected';

  const updateRes = await prisma.entityResolutionCandidate.updateMany({
    where: { id, status: 'PENDING' },
    data: {
      status: 'REJECTED',
      reviewedById: user.id,
      reviewedAt: new Date(),
      decisionReason
    }
  });

  if (updateRes.count !== 1) {
    throw AppError.conflict(409, 'Candidate not found or already processed');
  }

  // Anchor on ledger
  const payloadHash = crypto.createHash('sha256').update(JSON.stringify({
    action: 'REJECT_CANDIDATE',
    candidateId: id,
    reason: decisionReason
  })).digest('hex');

  await anchorOnLedger({
    type: 'EVIDENCE_HASH',
    resourceType: 'EntityResolutionCandidate',
    resourceId: id,
    payloadHash
  }).catch(err => logger.error(err, '[ledger] Failed to anchor ER decision'));

  AppResponse.ok(res, 'Candidate rejected', null);
}

export async function bulkReject(req: Request, res: Response): Promise<void> {
  const { ids, reason } = req.body as { ids: string[]; reason?: string };
  if (!ids || !ids.length) throw AppError.badRequest(400, 'ids array required');
  const user = getSessionUser(req);

  const updateRes = await prisma.entityResolutionCandidate.updateMany({
    where: { id: { in: ids }, status: 'PENDING' },
    data: {
      status: 'REJECTED',
      reviewedById: user.id,
      reviewedAt: new Date(),
      decisionReason: reason || 'Bulk rejected'
    }
  });

  AppResponse.ok(res, `Bulk rejected ${updateRes.count} candidates`, { count: updateRes.count });
}

export async function undoMerge(req: Request, res: Response): Promise<void> {
  const mergeId = req.params.id as string;
  const user = getSessionUser(req);

  const merge = await prisma.personMerge.findUnique({ where: { id: mergeId } });
  if (!merge) throw AppError.notFound(404, 'Merge not found');
  if (merge.undoneAt) throw AppError.badRequest(400, 'Merge already undone');

  await prisma.$transaction(async (tx) => {
    await tx.personMerge.update({
      where: { id: mergeId },
      data: { undoneAt: new Date() }
    });

    // Un-delete source person
    await tx.person.update({
      where: { id: merge.sourceId },
      data: { mergedIntoId: null }
    });

    const snap = merge.sourceSnapshot as any;
    
    // We would need to carefully reverse re-pointed items here using the snapshot data.
    // For now, restoring the person node allows them to be used again.
    // Full graph-level unmerge will be handled via the outbox event in P15.
    
    // Emit outbox event
    await tx.outboxEvent.create({
      data: {
        topic: 'person.unmerged',
        payload: { mergeId, sourceId: merge.sourceId, targetId: merge.targetId }
      }
    });
  });

  AppResponse.ok(res, 'Merge undone', null);
}
