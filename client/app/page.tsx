import { redirect } from "next/navigation";

export default function Home() {
  // Task U2 will implement role-aware routing logic here.
  // For now, redirect to the default protected route /cases
  redirect("/cases");
}
