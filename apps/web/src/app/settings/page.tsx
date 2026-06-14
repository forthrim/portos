import { getSyncStatus } from "@/lib/api";
import { GithubSyncPanel } from "@/components/GithubSyncPanel";

export default async function SettingsPage() {
  const syncStatus = await getSyncStatus();

  return (
    <div style={{ maxWidth: 640, margin: "0 auto" }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>Settings</h1>
      </div>

      <section>
        <h2 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600 }}>GitHub Sync</h2>
        <GithubSyncPanel status={syncStatus} />
      </section>
    </div>
  );
}
