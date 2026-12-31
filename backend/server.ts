import "dotenv/config";
import { createServer } from "http";
import express, { type Request, type Response } from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import { getAllowedOrigins } from "./config/cors.js";
import { initSocket } from "./config/socket.js";

import passport from "./config/passport.js";
import session from "express-session";
import router from "./routes/index.routes.js";

// Connect to MongoDB
connectDB();

const app = express();

app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);
app.use(express.json());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple API HIT LOGGER
app.use((req, res, next) => {
  const startTime = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - startTime;
    console.log(
      `API Hit: ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`
    );
  });
  next();
});

// API ROUTES BELOW
// app.use("/api/profile", profileRoutes);
// app.use("/api/auth", authRoutes);

app.use(
  session({
    secret: process.env.SESSION_SECRET || "alumni_portal_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24, // 24 hours
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use("/api", router);

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Alumni Portal Backend is running",
  });
});

const PORT = process.env.PORT || 5000;
const httpServer = createServer(app);
initSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
