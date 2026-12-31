import mongoose, { type Types } from "mongoose";

export interface IOAuthExchangeCode {
  codeHash: string;
  userId: Types.ObjectId;
  refreshTokenJtiHash: string;
  displayName?: string | undefined;
  photo?: string | undefined;
  expiresAt: Date;
  createdAt?: Date;
}

const oauthExchangeCodeSchema = new mongoose.Schema<IOAuthExchangeCode>(
  {
    codeHash: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refreshTokenJtiHash: {
      type: String,
      required: true,
    },
    displayName: { type: String },
    photo: { type: String },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const OAuthExchangeCode = mongoose.model<IOAuthExchangeCode>(
  "OAuthExchangeCode",
  oauthExchangeCodeSchema
);

export default OAuthExchangeCode;
