import { eventType} from "inngest";
import { z } from "zod";


const sourceCreated = eventType("source/created", {
    schema: z.object({
        sourceId: z.string(),
        workspaceId: z.string(),
    }),
});

export {
    sourceCreated
}