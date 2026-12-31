import "dotenv/config";
import { createServer } from "http";
import express, { type Request, type Response } from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import { getAllowedOrigins } from "./config/cors.js";
import {
  getSessionSecret,
  isProduction,
  validateSecurityEnv,
} from "./config/env.js";
import { initSocket } from "./config/socket.js";

import passport from "./config/passport.js";
import session from "express-session";
import router from "./routes/index.routes.js";
import {
  helmetMiddleware,
  mongoHealthHandler,
  requireMongoHealth,
  nosqlInjectionMiddleware,
  sqlInjectionMiddleware,
  xmlInjectionMiddleware,
  globalRateLimiter,
} from "./middleware/security/index.js";

// Fail fast if required security secrets are missing or too weak
validateSecurityEnv();

// Connect to MongoDB
connectDB();

const app = express();

// Trust first reverse proxy (Nginx, Render, etc.) for secure cookies & rate limiting
app.set("trust proxy", 1);

// Security headers (Helmet)
app.use(helmetMiddleware);

app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);

// Explicit request body size limits
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Input injection protection (NoSQL, SQL, XML/XXE)
app.use(nosqlInjectionMiddleware);
app.use(sqlInjectionMiddleware);
app.use(xmlInjectionMiddleware);

// Global API rate limiter
app.use("/api", globalRateLimiter);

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

app.use(
  session({
    secret: getSessionSecret(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: isProduction(),
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24, // 24 hours
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

// MongoDB health check endpoints (must stay outside requireMongoHealth)
app.get("/health/mongo", mongoHealthHandler);
app.get("/api/health/mongo", mongoHealthHandler);

// Routes
app.use("/api", requireMongoHealth, router);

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
