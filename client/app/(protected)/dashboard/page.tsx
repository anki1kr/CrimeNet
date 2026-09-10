import { requireAuth,SignOutButton } from "@/features/auth";

export default async function DashboardPage() {
    const session = await requireAuth();

    return <>
    {session.user.name}
    <SignOutButton />
    </> ;
}
