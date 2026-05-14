import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";
import { SyncAgentClient, type SyncAgentConfig } from "@syncagent/js";

const SyncAgentContext = createContext<SyncAgentClient | null>(null);

export function SyncAgentProvider({
  config,
  children,
}: {
  config: SyncAgentConfig;
  children: ReactNode;
}) {
  // Serialize config to detect meaningful changes (excluding functions which can't be compared)
  const configKey = useMemo(() => {
    const { onBeforeToolCall, onAfterToolCall, tools, ...rest } = config;
    return JSON.stringify(rest);
  }, [config]);

  const toolsRef = useRef(config.tools);
  toolsRef.current = config.tools;

  const client = useMemo(
    () => new SyncAgentClient(config),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configKey]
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
