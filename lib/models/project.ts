import mongoose, { Schema, Document } from "mongoose";

export interface IProjectMember {
  userId: mongoose.Types.ObjectId;
  role: "owner" | "admin" | "member" | "viewer";
  joinedAt: Date;
}

export interface IEscalationRule {
  id: string;
  name: string;
  type: "sentiment" | "keyword" | "repeated_failure" | "manual_request";
  config: Record<string, any>;
  priority: number;
  isActive: boolean;
}

export interface IChannelConfig {
  type: "whatsapp" | "email" | "sms" | "slack" | "discord";
  status: "connected" | "disconnected" | "error";
  credentials: Record<string, string>;
  activatedAt: Date | null;
  lastError: string | null;
}

export interface IProjectCustomerAgent {
  enabled: boolean;
  persona: {
    name: string;
    avatarUrl: string;
    welcomeMessage: string;
    toneDirective: string;
    fallbackMessage: string;
  };
  businessHours: {
    enabled: boolean;
    timezone: string;
    schedule: { day: number; start: string; end: string }[];
    autoReply: string;
  };
  escalation: {
    rules: IEscalationRule[];
    timeoutMinutes: number;
  };
  channels: IChannelConfig[];
  confirmWrites: boolean;
  knowledgeBaseId: mongoose.Types.ObjectId | null;
  memoryTtlDays: number;
}

export interface IProject extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  dbType: "mongodb" | "postgresql" | "mysql" | "sqlite" | "mssql" | "supabase";
  allowedOperations: ("read" | "create" | "update" | "delete")[];
  allowedCollections: string[];
  blockedCollections: string[];
  schemaCache: Record<string, any>;
  schemaCachedAt: Date | null;
  /** AI model to use for this project. Enterprise plans can choose. */
  aiModel: string;
  apiKeys: {
    key: string;
    prefix: string;
    name: string;
    /** Per-key operation restrictions. If empty, inherits project-level operations. */
    operations: ("read" | "create" | "update" | "delete")[];
    createdAt: Date;
    lastUsedAt: Date | null;
  }[];
  members: IProjectMember[];
  paystackCustomerCode: string | null;
  subscriptionCode: string | null;
  subscriptionEmailToken: string | null;
  subscriptionStatus: "active" | "cancelled" | "none";
  usage: {
    requestsThisMonth: number;
    periodStart: Date;
  };
  plan: "free" | "starter" | "pro" | "enterprise";
  /** Whether to send weekly usage digest emails */
  weeklyDigest: boolean;
  isActive: boolean;
  /** Customer agent mode configuration */
  customerAgent: IProjectCustomerAgent;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    dbType: { type: String, enum: ["mongodb", "postgresql", "mysql", "sqlite", "mssql", "supabase"], required: true },
    allowedOperations: {
      type: [String],
      enum: ["read", "create", "update", "delete"],
      default: ["read", "create", "update", "delete"],
    },
    allowedCollections: { type: [String], default: [] },
    blockedCollections: { type: [String], default: [] },
    schemaCache: { type: Schema.Types.Mixed, default: {} },
    schemaCachedAt: { type: Date, default: null },
    aiModel: { type: String, default: "gpt-4o-mini" },
    apiKeys: [
      {
        key: String,
        prefix: String,
        name: String,
        operations: { type: [String], enum: ["read", "create", "update", "delete"], default: [] },
        createdAt: { type: Date, default: Date.now },
        lastUsedAt: { type: Date, default: null },
      },
    ],
    members: [
      {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, enum: ["owner", "admin", "member", "viewer"], default: "member" },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    paystackCustomerCode: { type: String, default: null },
    subscriptionCode: { type: String, default: null },
    subscriptionEmailToken: { type: String, default: null },
    subscriptionStatus: { type: String, enum: ["active", "cancelled", "none"], default: "none" },
    usage: {
      requestsThisMonth: { type: Number, default: 0 },
      periodStart: { type: Date, default: Date.now },
    },
    plan: { type: String, enum: ["free", "starter", "pro", "enterprise"], default: "free" },
    weeklyDigest: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    customerAgent: {
      enabled: { type: Boolean, default: false },
      persona: {
        name: { type: String, maxlength: 50, default: "" },
        avatarUrl: {
          type: String,
          default: "",
          validate: {
            validator: function (v: string) {
              if (!v) return true;
              return /^https:\/\/.+/.test(v);
            },
            message: "Avatar URL must be a valid HTTPS URL",
          },
        },
        welcomeMessage: { type: String, maxlength: 500, default: "" },
        toneDirective: { type: String, maxlength: 200, default: "" },
        fallbackMessage: { type: String, maxlength: 500, default: "" },
      },
      businessHours: {
        enabled: { type: Boolean, default: false },
        timezone: { type: String, default: "UTC" },
        schedule: [
          {
            day: { type: Number, min: 0, max: 6 },
            start: { type: String, default: "09:00" },
            end: { type: String, default: "17:00" },
          },
        ],
        autoReply: { type: String, maxlength: 500, default: "" },
      },
      escalation: {
        rules: [
          {
            id: { type: String, required: true },
            name: { type: String, required: true },
            type: {
              type: String,
              enum: ["sentiment", "keyword", "repeated_failure", "manual_request"],
              required: true,
            },
            config: { type: Schema.Types.Mixed, default: {} },
            priority: { type: Number, default: 0 },
            isActive: { type: Boolean, default: true },
          },
        ],
        timeoutMinutes: { type: Number, min: 1, max: 60, default: 5 },
      },
      channels: [
        {
          type: {
            type: String,
            enum: ["whatsapp", "email", "sms", "slack", "discord"],
            required: true,
          },
          status: {
            type: String,
            enum: ["connected", "disconnected", "error"],
            default: "disconnected",
          },
          credentials: { type: Schema.Types.Mixed, default: {} },
          activatedAt: { type: Date, default: null },
          lastError: { type: String, default: null },
        },
      ],
      confirmWrites: { type: Boolean, default: true },
      knowledgeBaseId: { type: Schema.Types.ObjectId, ref: "KnowledgeBase", default: null },
      memoryTtlDays: { type: Number, default: 90, min: 1, max: 365 },
    },
  },
  { timestamps: true }
);

export default mongoose.models.Project || mongoose.model<IProject>("Project", ProjectSchema);
