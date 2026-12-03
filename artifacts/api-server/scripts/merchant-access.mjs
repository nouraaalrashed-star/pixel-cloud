import { clerkClient } from "@clerk/express";

// Run only from a trusted server shell in the intended environment.
// Existing users only: no implicit first-user or signup-based privilege grants.
const [action, email] = process.argv.slice(2);
if (!["grant", "revoke"].includes(action) || !email || !email.includes("@")) {
  throw new Error("Usage: pnpm --filter @workspace/api-server merchant:access grant|revoke owner@example.com");
}
const matches = await clerkClient.users.getUserList({ emailAddress: [email], limit: 10 });
const user = matches.data.find((candidate) => candidate.emailAddresses.some(
  (address) => address.emailAddress.toLowerCase() === email.toLowerCase() && address.verification?.status === "verified",
));
if (!user) throw new Error("No account with that verified email exists in this environment. Sign up and verify the email first.");
if (action === "grant" && user.publicMetadata.role && user.publicMetadata.role !== "merchant") {
  throw new Error("This user already has another role. Review it before replacing it.");
}
if (action === "revoke" && user.publicMetadata.role !== "merchant") {
  process.stdout.write("No merchant role to revoke.\n");
} else {
  await clerkClient.users.updateUserMetadata(user.id, {
    publicMetadata: { role: action === "grant" ? "merchant" : null },
  });
  process.stdout.write(action === "grant" ? "Merchant access granted. Reload the merchant page.\n" : "Merchant access revoked.\n");
}
