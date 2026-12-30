import mongoose, { Schema, Document } from "mongoose";

export type ExternalApiHttpMethod = "GET" | "POST";
export type ExternalApiAuthMethod = "bearer" | "header" | "apiKey";

export interface IResponseMapping {
  /** Dot-notation path into the JSON response (e.g. "data.shipment.status") */
  sourcePath: string;
  /** Output alias (e.g. "status") */
  alias: string;
}

export interface IExternalApiIntegration {
  name: string;
  description: string;
  endpointUrlTemplate: string;
  httpMethod: ExternalApiHttpMethod;
  authMethod: ExternalApiAuthMethod;
  authCredentials: {
    token?: string;
    headerName?: string;
    headerValue?: string;
    paramName?: string;
    paramValue?: string;
  };
  requestTemplate?: string;
  responseMappings: IResponseMapping[];
  rateLimit: number;
  cacheTtl: number;
  enabled: boolean;
}

export interface IExternalApiConfiguration extends Document {
  projectId: mongoose.Types.ObjectId;
  integrations: IExternalApiIntegration[];
  createdAt: Date;
  updatedAt: Date;
}

const ResponseMappingSchema = new Schema<IResponseMapping>(
  {
    sourcePath: { type: String, required: true },
    alias: { type: String, required: true },
  },
  { _id: false }
);

const ExternalApiIntegrationSchema = new Schema<IExternalApiIntegration>(
  {
    name: {
      type: String,
      required: true,
      validate: {
        validator: function (v: string) {
          return /^[a-z0-9_]{1,64}$/.test(v);
        },
        message:
          "Integration name must contain only lowercase alphanumeric characters and underscores (1-64 chars)",
      },
    },
    description: { type: String, required: true, minlength: 1 },
    endpointUrlTemplate: {
      type: String,
      required: true,
      validate: {
        validator: function (v: string) {
          return v.startsWith("https://");
        },
        message: "Endpoint URL template must start with https://",
      },
    },
    httpMethod: {
      type: String,
      enum: ["GET", "POST"],
      required: true,
    },
    authMethod: {
      type: String,
      enum: ["bearer", "header", "apiKey"],
      required: true,
    },
    authCredentials: {
      token: { type: String },
      headerName: { type: String },
      headerValue: { type: String },
      paramName: { type: String },
      paramValue: { type: String },
    },
    requestTemplate: { type: String },
    responseMappings: { type: [ResponseMappingSchema], default: [] },
    rateLimit: { type: Number, default: 10, min: 0 },
    cacheTtl: { type: Number, default: 60, min: 0 },
    enabled: { type: Boolean, default: false },
  },
  { _id: false }
);

const ExternalApiConfigurationSchema = new Schema<IExternalApiConfiguration>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      unique: true,
      index: true,
    },
    integrations: { type: [ExternalApiIntegrationSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.models.ExternalApiConfiguration ||
  mongoose.model<IExternalApiConfiguration>(
    "ExternalApiConfiguration",
    ExternalApiConfigurationSchema
  );
