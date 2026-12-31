import mongoose, { type Document, type Types } from "mongoose";

export interface IUser {
  name?: string;
  displayName?: string;
  email: string;
  password: string;
  role: "ADMIN" | "STUDENT" | "ALUMNI";
  isActive: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectReason?: string;
  username?: string;
  profilePic?: string;
  needsStudentOnboarding?: boolean;
  registrationResubmittedAt?: Date;
  savedPosts?: Types.ObjectId[];
  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new mongoose.Schema<IUser>(
  {
    name: { type: String },
    displayName: { type: String },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['ADMIN','STUDENT','ALUMNI'], default: 'STUDENT' },
    isActive: { type: Boolean, default: true },
    status: { type: String, enum: ['PENDING','APPROVED','REJECTED'], default: 'PENDING' },
    rejectReason: { type: String },
    username: { type: String },
    profilePic: { type: String },
    needsStudentOnboarding: { type: Boolean, default: false },
    registrationResubmittedAt: { type: Date },
    savedPosts: { type: [mongoose.Schema.Types.ObjectId], ref: "Post", default: [] },
  },
  { timestamps: true }
);

const User = mongoose.model<IUser>("User", userSchema);

export default User;

