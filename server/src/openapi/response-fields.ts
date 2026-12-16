/**
 * Response fields the web app reads. Only these are spelled out: the answers hold more, so every
 * object stays open. Bodies follow the AppResponse envelope.
 */
import { z } from 'zod';

const answer = (data: z.ZodType) => ({
  description: 'Success',
  content: { 'application/json': { schema: z.looseObject({ success: z.boolean(), message: z.string(), data }) } },
});

/** How a name was arrived at; null when it is not known or the person is protected. */
const identitySource = z.string().nullable();
const person = z.looseObject({ identitySource });
const items = z.array(person);

export const peopleListAnswer = answer(z.looseObject({ people: items }));
export const personProfileAnswer = answer(z.looseObject({ relationships: z.array(z.looseObject({ person })) }));
export const caseOverviewAnswer = answer(z.looseObject({ people: z.looseObject({ items }).nullable() }));
/** Person nodes carry `identitySource`; other kinds of node do not. */
export const linkChartAnswer = answer(
  z.looseObject({ nodes: z.array(z.looseObject({ identitySource: identitySource.optional() })) }),
);

export const evidenceUploadAnswer = answer(
  z.looseObject({
    results: z.array(
      z.looseObject({
        fileName: z.string(),
        evidenceFileId: z.string(),
        status: z.string(),
        sourceType: z.string().nullable(),
        /** The case already held this file, so nothing new was added. */
        duplicate: z.boolean(),
        suggestedSourceType: z.string().nullable(),
      }),
    ),
    errors: z.array(z.looseObject({ fileName: z.string().optional(), error: z.string() })).optional(),
  }),
);

/** `ledgerEntryId` is left out when the file is read under an access grant. */
export const evidenceDetailAnswer = answer(
  z.looseObject({ evidence: z.looseObject({ ledgerEntryId: z.string().nullable().optional() }) }),
);
