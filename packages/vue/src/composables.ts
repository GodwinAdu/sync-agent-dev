import { ref, readonly, type Ref } from "vue";
import { SyncAgentClient, type SyncAgentConfig, type Message, type ToolData } from "@syncagent/js";

export interface UseSyncAgentOptions {
  client: SyncAgentClient;
  context?: Record<string, any>;
  onData?: (data: ToolData) => void;
  /** Called when the agent's status changes (connecting, querying, thinking, done) */
  onStatus?: (step: string, label: string) => void;
}

export interface UseSyncAgentReturn {
  messages: Ref<Message[]>;
  isLoading: Ref<boolean>;
  error: Ref<Error | null>;
  status: Ref<{ step: string; label: string } | null>;
  lastData: Ref<ToolData | null>;
  sendMessage: (content: string) => Promise<void>;
  /** Programmatically set messages — useful for hydrating from a backend */
  setMessages: (msgs: Message[]) => void;
  stop: () => void;
  reset: () => void;
}

export function useSyncAgent(options: UseSyncAgentOptions): UseSyncAgentReturn {
  const { client } = options;
  const messages = ref<Message[]>([]);
  const isLoading = ref(false);
  const error = ref<Error | null>(null);
  const status = ref<{ step: string; label: string } | null>(null);
  const lastData = ref<ToolData | null>(null);
  let abortController: AbortController | null = null;

  async function sendMessage(content: string) {
    if (!content.trim() || isLoading.value) return;

    const userMsg: Message = { role: "user", content };
    const updated = [...messages.value, userMsg];
    messages.value = updated;
    isLoading.value = true;
    error.value = null;
    status.value = null;
    lastData.value = null;

    const placeholder: Message = { role: "assistant", content: "" };
    messages.value = [...updated, placeholder];
    abortController = new AbortController();

    // Track streaming content separately to avoid mutating the placeholder object
    let streamingText = "";

    try {
      await (client as any).chat(updated, {
        signal: abortController.signal,
        context: options.context,
        onStatus: (step: string, label: string) => { status.value = { step, label }; options.onStatus?.(step, label); },
        onData: (data: ToolData) => { lastData.value = data; options.onData?.(data); },
        onToken: (token: string) => {
          streamingText += token;
          const msgs = [...messages.value];
          msgs[msgs.length - 1] = { role: "assistant", content: streamingText };
          messages.value = msgs;
        },
        onComplete: (text: string) => {
          status.value = null;
          const msgs = [...messages.value];
          msgs[msgs.length - 1] = { role: "assistant", content: text };
          messages.value = msgs;
        },
      });
    } catch (e: any) {
      if (e.name !== "AbortError") {
        error.value = e instanceof Error ? e : new Error(String(e));
        const msgs = [...messages.value];
        if (msgs[msgs.length - 1]?.content === "") messages.value = msgs.slice(0, -1);
      }
    } finally {
      isLoading.value = false;
      status.value = null;
      abortController = null;
    }
  }

  function stop() { abortController?.abort(); }

  function setMessagesManually(msgs: Message[]) {
    messages.value = msgs;
  }

  function reset() {
    abortController?.abort();
    messages.value = [];
    error.value = null;
    isLoading.value = false;
    status.value = null;
    lastData.value = null;
  }

  return { messages, isLoading, error, status, lastData, sendMessage, setMessages: setMessagesManually, stop, reset };
}

export function useSyncAgentClient(config: SyncAgentConfig): SyncAgentClient {
  return new SyncAgentClient(config);
}
