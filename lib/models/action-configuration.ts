import mongoose, { Schema, Document } from "mongoose";

export type ActionToolType =
  | "send_email"
  | "trigger_webhook"
  | "create_ticket"
  | "schedule_callback";

export type AuthMethod = "bearer" | "header";

export interface IGuardrail {
  type:
    | "max_per_conversation"
    | "approved_domains"
    | "allowed_events"
    | "scheduling_window";
  config: Record<string, any>;
}

export interface IActionToolConfig {
  toolType: ActionToolType;
  enabled: boolean;
  endpointUrl: string;
  authMethod: AuthMethod;
  authCredentials: {
    headerName?: string;
    headerValue?: string;
    token?: string;
    secret?: string;
  };
  guardrails: IGuardrail[];
}

export interface IActionConfiguration extends Document {
  projectId: mongoose.Types.ObjectId;
  tools: IActionToolConfig[];
  createdAt: Date;
  updatedAt: Date;
}

const GuardrailSchema = new Schema<IGuardrail>(
  {
    type: {
      type: String,
      enum: [
        "max_per_conversation",
        "approved_domains",
        "allowed_events",
        "scheduling_window",
      ],
      required: true,
    },
    config: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const ActionToolConfigSchema = new Schema<IActionToolConfig>(
  {
    toolType: {
      type: String,
      enum: ["send_email", "trigger_webhook", "create_ticket", "schedule_callback"],
      required: true,
    },
    enabled: { type: Boolean, default: false },
    endpointUrl: {
      type: String,
      required: true,
      validate: {
        validator: function (v: string) {
          return /^https:\/\/.+/.test(v);
        },
        message: "Endpoint URL must be a valid HTTPS URL",
      },
    },
    authMethod: {
      type: String,
      enum: ["bearer", "header"],
      required: true,
    },
    authCredentials: {
      headerName: { type: String },
      headerValue: { type: String },
      token: { type: String },
      secret: { type: String },
    },
    guardrails: { type: [GuardrailSchema], default: [] },
  },
  { _id: false }
);

const ActionConfigurationSchema = new Schema<IActionConfiguration>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      unique: true,
      index: true,
    },
    tools: { type: [ActionToolConfigSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.models.ActionConfiguration ||
  mongoose.model<IActionConfiguration>("ActionConfiguration", ActionConfigurationSchema);
