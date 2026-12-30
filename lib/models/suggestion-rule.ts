import mongoose, { Schema, Document } from "mongoose";

export type ConditionOperator =
  | "equals"
  | "notEquals"
  | "greaterThan"
  | "lessThan"
  | "greaterThanOrEqual"
  | "lessThanOrEqual"
  | "exists"
  | "notExists"
  | "contains"
  | "before"
  | "after";

export interface ISuggestionRule extends Document {
  projectId: string;
  name: string;
  triggerQuery: {
    collection: string;
    filter: Record<string, any>;
  };
  condition: {
    field: string;
    operator: ConditionOperator;
    value?: any;
  };
  suggestionTemplate: string;
  priority: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SuggestionRuleSchema = new Schema<ISuggestionRule>(
  {
    projectId: { type: String, required: true },
    name: { type: String, required: true },
    triggerQuery: {
      collection: { type: String, required: true },
      filter: { type: Schema.Types.Mixed, default: {} },
    },
    condition: {
      field: { type: String, required: true },
      operator: {
        type: String,
        required: true,
        enum: [
          "equals",
          "notEquals",
          "greaterThan",
          "lessThan",
          "greaterThanOrEqual",
          "lessThanOrEqual",
          "exists",
          "notExists",
          "contains",
          "before",
          "after",
        ],
      },
      value: { type: Schema.Types.Mixed },
    },
    suggestionTemplate: { type: String, required: true },
    priority: { type: Number, required: true, default: 0 },
    enabled: { type: Boolean, required: true, default: true },
  },
  { timestamps: true }
);

// Unique compound index: one rule name per project
SuggestionRuleSchema.index({ projectId: 1, name: 1 }, { unique: true });

// Query index for fetching enabled rules per project
SuggestionRuleSchema.index({ projectId: 1, enabled: 1 });

export default mongoose.models.SuggestionRule ||
  mongoose.model<ISuggestionRule>("SuggestionRule", SuggestionRuleSchema);
