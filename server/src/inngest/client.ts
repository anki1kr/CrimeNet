import { Inngest, eventType, staticSchema } from "inngest";

export type SourceCreatedData = {
    sourceId: string;
    workspaceId: string;
};

export const sourceCreated = eventType("source/created", {
    schema: staticSchema<SourceCreatedData>(),
});

export const inngest = new Inngest({ id: "crimenet" });