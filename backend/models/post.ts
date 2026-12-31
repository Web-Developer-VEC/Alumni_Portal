import { Schema, model, Document, Types } from "mongoose";

export interface IComment {
  user: Types.ObjectId;
  text: string;
  createdAt?: Date;
}

export const commentSchema = new Schema<IComment>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true },
  },
  { timestamps: true }
);

export interface IPostReport {
  user?: Types.ObjectId;
  reason: string;
  note?: string;
  createdAt?: Date;
}

export interface IPost extends Document {
  title: string;
  content: string;
  link?: string;
  startTime?: Date;
  endTime?: Date;
  fileUrls: string[];
  author: Types.ObjectId;

  company?: string;
  role?: string;
  eligibility?: string;
  location?: string;
  type?: "Full-time" | "Internship" | "Part-time" | "Contract";
  freshers?: boolean;
  remote?: boolean;
  referralAvailable?: boolean;
  highVolumeReferrals?: boolean;
  directReferral?: string;
  package?: string;
  deadline?: Date;
  ppo?: string;
  hiringLoop?: string;
  skills?: string[];
  pledge?: string;
  tags?: string[];
  applyLink?: string;
  applyLabel?: string;

  views: number;
  viewedBy: Types.ObjectId[];
  likes: number;
  likedBy: Types.ObjectId[];
  shares: number;
  sharedBy: Types.ObjectId[];
  comments: IComment[];
  isAnnouncement?: boolean;
  reports?: IPostReport[];
  reportCount?: number;
}

export const postSchema = new Schema<IPost>(
  {
    title: { type: String, required: true },
    content: { type: String, required: true },
    link: { type: String },
    startTime: { type: Date },
    endTime: { type: Date },
    fileUrls: { type: [String], default: [] },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },

    company: { type: String },
    role: { type: String },
    eligibility: { type: String },
    location: { type: String },
    type: {
      type: String,
      enum: ["Full-time", "Internship", "Part-time", "Contract"],
    },
    freshers: { type: Boolean, default: false },
    remote: { type: Boolean, default: false },
    referralAvailable: { type: Boolean, default: false },
    highVolumeReferrals: { type: Boolean, default: false },
    directReferral: { type: String },

    package: { type: String },
    deadline: { type: Date },
    ppo: { type: String },
    hiringLoop: { type: String },
    skills: { type: [String], default: [] },
    pledge: { type: String },
    tags: { type: [String], default: [] },
    applyLink: { type: String },
    applyLabel: { type: String },

    views: { type: Number, default: 0 },
    viewedBy: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    likes: { type: Number, default: 0 },
    likedBy: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    shares: { type: Number, default: 0 },
    sharedBy: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    comments: { type: [commentSchema], default: [] },
    isAnnouncement: { type: Boolean, default: false },
    reports: {
      type: [
        {
          user: { type: Schema.Types.ObjectId, ref: "User" },
          reason: { type: String, required: true },
          note: { type: String, default: "" },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    reportCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default model<IPost>("Post", postSchema);
