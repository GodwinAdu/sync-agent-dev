import { createContext, useContext, useMemo, type ReactNode } from "react";
import { SyncAgentClient, type SyncAgentConfig } from "@syncagent/js";

const SyncAgentContext = createContext<SyncAgentClient | null>(null);

export function SyncAgentProvider({
  config,
  children,
}: {
  config: SyncAgentConfig;
  children: ReactNode;
}) {
  const client = useMemo(
    () => new SyncAgentClient(config),
    [config.apiKey, config.connectionString]
  );
  return (
    <SyncAgentContext.Provider value={client}>
      {children}
    </SyncAgentContext.Provider>
  );
}

export function useSyncAgentClient() {
  const client = useContext(SyncAgentContext);
  if (!client) throw new Error("useSyncAgentClient must be used within <SyncAgentProvider>");
  return client;
}
