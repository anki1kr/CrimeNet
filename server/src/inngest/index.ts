import { inngest } from "./client.js";
import * as inngestEventTypes from './types'


export const processSource = inngest.createFunction(
    {
        id: "process-source",
        retries: 3,
        triggers: [{ event: inngestEventTypes.sourceCreated }],
    },
    async ({ event, step }) => {
        const { sourceId,workspaceId } = event.data;

        await step.run("mark-processing", () =>console.log(sourceId,workspaceId));

    }
);

export const functions = [processSource];