// src/composables.ts
import { ref } from "vue";
import { SyncAgentClient } from "@syncagent/js";
function useSyncAgent(options) {
  const { client } = options;
  const messages = ref([]);
  const isLoading = ref(false);
  const error = ref(null);
  const status = ref(null);
  const lastData = ref(null);
  let abortController = null;
  async function sendMessage(content) {
    if (!content.trim() || isLoading.value) return;
    const userMsg = { role: "user", content };
    const updated = [...messages.value, userMsg];
    messages.value = updated;
    isLoading.value = true;
    error.value = null;
    status.value = null;
    lastData.value = null;
    const placeholder = { role: "assistant", content: "" };
    messages.value = [...updated, placeholder];
    abortController = new AbortController();
    let streamingText = "";
    try {
      await client.chat(updated, {
        signal: abortController.signal,
        context: options.context,
        onStatus: (step, label) => {
          status.value = { step, label };
          options.onStatus?.(step, label);
        },
        onData: (data) => {
          lastData.value = data;
          options.onData?.(data);
        },
        onToken: (token) => {
          streamingText += token;
          const msgs = [...messages.value];
          msgs[msgs.length - 1] = { role: "assistant", content: streamingText };
          messages.value = msgs;
        },
        onComplete: (text) => {
          status.value = null;
          const msgs = [...messages.value];
          msgs[msgs.length - 1] = { role: "assistant", content: text };
          messages.value = msgs;
        }
      });
    } catch (e) {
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
  function stop() {
    abortController?.abort();
  }
  function setMessagesManually(msgs) {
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
function useSyncAgentClient(config) {
  return new SyncAgentClient(config);
}

// src/index.ts
import { SyncAgentClient as SyncAgentClient2, detectPageContext } from "@syncagent/js";
export {
  SyncAgentClient2 as SyncAgentClient,
  detectPageContext,
  useSyncAgent,
  useSyncAgentClient
};
