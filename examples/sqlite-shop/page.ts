/** The page of the example shop. SyncAgent is the two script tags at the end. */
export function page({ user, support, app }: { user: { name: string; shopId: number }; support: boolean; app: string }): string {
  const questions = support
    ? ["Which products do you have?", "I want to talk to a real person"]
    : ["Which product sells best?", "How many orders are pending?", "Who spent the most this month?", "Set the stock of product 3 to 20"];
  const options = support
    ? { endpoint: "/api/syncagent", customerMode: true, title: "Shop support", subtitle: "How can we help?", open: true }
    : { endpoint: "/api/syncagent", title: "Shop assistant", subtitle: `Shop ${user.shopId}`, open: true };
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Example shop</title>
<style>
  body { font: 16px/1.6 system-ui, sans-serif; max-width: 32rem; margin: 3rem; color: #1e293b }
  nav a { margin-right: 1rem } code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px }
</style>
<h1>${support ? "Shop support" : "Shop " + user.shopId}</h1>
<nav><a href="/">Assistant</a><a href="/support">Support chat</a></nav>
<p>You are <strong>${user.name}</strong>, and see shop ${user.shopId} only.
  <a href="/?user=${user.name === "Ama" ? "kofi" : "ama"}">Become ${user.name === "Ama" ? "Kofi, of shop 2" : "Ama, of shop 1"}</a></p>
<p>Try:</p>
<ul>${questions.map((q) => `<li>${q}</li>`).join("")}</ul>
${support ? `<p>Ask for a person, and answer in the project's Live Inbox in <a href="${app}/dashboard">SyncAgent</a>.</p>` : ""}
<script src="${app}/api/v1/widget"></script>
<script>SyncAgent.init(${JSON.stringify(options)});</script>
</html>`;
}
