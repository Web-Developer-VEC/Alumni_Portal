import type { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { getAllowedOrigins } from "./cors.js";
import { getJwtSecret } from "./env.js";

interface SocketJwtPayload {
  id: string;
  role?: string;
  email?: string;
}

let ioInstance: SocketIOServer | null = null;
const onlineUserSockets = new Map<string, Set<string>>();

export const isUserOnline = (userId: string): boolean => {
  const sockets = onlineUserSockets.get(String(userId));
  return Boolean(sockets && sockets.size > 0);
};

export const getOnlineUserIds = (): string[] =>
  Array.from(onlineUserSockets.keys());

export const initSocket = (httpServer: HttpServer): SocketIOServer => {
  ioInstance = new SocketIOServer(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    const authToken = socket.handshake.auth?.token as string | undefined;
    const headerAuth = socket.handshake.headers?.authorization;
    const bearerToken = headerAuth?.startsWith("Bearer ")
      ? headerAuth.split(" ")[1]
      : undefined;
    const token = authToken || bearerToken;

    if (!token) {
      next(new Error("Authentication error: No token provided"));
      return;
    }

    try {
      const decoded = jwt.verify(
        token,
        getJwtSecret()
      ) as SocketJwtPayload;
      if (!mongoose.isValidObjectId(decoded.id)) { next(new Error("Invalid account")); return; }
      const user = await User.findById(decoded.id).select("role isActive").lean();
      if (!user || user.isActive === false) { next(new Error("Account access suspended")); return; }
      socket.data.userId = decoded.id;
      socket.data.role = user.role;
      next();
    } catch {
      next(new Error("Authentication error: Invalid or expired token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) {
      socket.join(`user:${userId}`);
      let userSockets = onlineUserSockets.get(userId);
      const wasOffline = !userSockets || userSockets.size === 0;
      if (!userSockets) {
        userSockets = new Set<string>();
        onlineUserSockets.set(userId, userSockets);
      }
      userSockets.add(socket.id);

      socket.emit("presence:sync", { onlineUserIds: getOnlineUserIds() });
      if (wasOffline) {
        ioInstance?.emit("presence:update", { userId, online: true });
      }
    }

    socket.on("disconnect", () => {
      if (!userId) return;
      const userSockets = onlineUserSockets.get(userId);
      if (!userSockets) return;
      userSockets.delete(socket.id);
      if (userSockets.size === 0) {
        onlineUserSockets.delete(userId);
        ioInstance?.emit("presence:update", { userId, online: false });
      }
    });
  });

  return ioInstance;
};

export const getIO = (): SocketIOServer | null => ioInstance;
