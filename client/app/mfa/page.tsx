import { StatusPage } from "@/components/status/status-page";

export default function TwoStepPage() {
    return (
        <StatusPage
            title="This action needs two-step verification"
            body="Nothing was changed. CrimeNet cannot run the two-step check on screen yet, so ask an administrator to carry out this action."
        />
    );
}
