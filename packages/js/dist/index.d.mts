interface ToolParameter {
    type: "string" | "number" | "boolean" | "object" | "array";
    description?: string;
    required?: boolean;
    enum?: string[];
}
interface ToolDefinition {
    description: string;
    inputSchema: Record<string, ToolParameter>;
    execute: (args: Record<string, any>) => any | Promise<any>;
}
interface SyncAgentConfig {
    apiKey: string;
    /** Your database connection string — sent at runtime, never stored on SyncAgent servers */
    connectionString: string;
    /** Custom tools the AI agent can call — executed client-side in your app */
    tools?: Record<string, ToolDefinition>;
}
interface Message {
    role: "user" | "assistant";
    content: string;
}
interface ChatOptions {
    onToken?: (token: string) => void;
    onComplete?: (text: string) => void;
    onError?: (error: Error) => void;
    onToolCall?: (toolName: string, args: Record<string, any>, result: any) => void;
    onStatus?: (step: string, label: string) => void;
    signal?: AbortSignal;
}
interface ChatResult {
    text: string;
}
interface SchemaField {
    name: string;
    type: string;
    sampleValue?: any;
}
interface CollectionSchema {
    name: string;
    fields: SchemaField[];
    documentCount?: number;
}

declare class SyncAgentClient {
    private apiKey;
    private baseUrl;
    private connectionString;
    private tools;
    constructor(config: SyncAgentConfig);
    private headers;
    private toWireMessages;
    /** Serialize tool definitions for the API (strips execute functions) */
    private serializeTools;
    chat(messages: Message[], options?: ChatOptions): Promise<ChatResult>;
    private chatLoop;
    getSchema(): Promise<CollectionSchema[]>;
}

export { type ChatOptions, type ChatResult, type CollectionSchema, type Message, type SchemaField, SyncAgentClient, type SyncAgentConfig, type ToolDefinition, type ToolParameter };
