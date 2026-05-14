import mongoose, { Schema, Document } from "mongoose";

export interface IProjectMember {
  userId: mongoose.Types.ObjectId;
  role: "owner" | "admin" | "member" | "viewer";
  joinedAt: Date;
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
  },
  { timestamps: true }
);

export default mongoose.models.Project || mongoose.model<IProject>("Project", ProjectSchema);
