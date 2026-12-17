import "dotenv/config";
import { createServer } from "http";
import express, { type Request, type Response } from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import { initSocket } from "./config/socket.js";

import passport from "./config/passport.js";
import session from "express-session";
import router from "./routes/index.routes.js";

// Connect to MongoDB
connectDB();

const app = express();

app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:3000"],
    credentials: true,
  })
);
app.use(express.json());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API REQUEST & RESPONSE LOGGER
app.use((req, res, next) => {
  const startTime = Date.now();
  let responseBody: unknown = null;

  // Capture JSON response
  const originalJson = res.json;

  res.json = function (body) {
    responseBody = body;
    return originalJson.call(this, body);
  };

  // Capture send response
  const originalSend = res.send;

  res.send = function (body) {
    if (responseBody === null) {
      responseBody = body;
    }

    return originalSend.call(this, body);
  };

  res.on("finish", () => {
    const hitData = {
      timestamp: new Date().toISOString(),
      ip: req.ip,
      method: req.method,
      endpoint: req.originalUrl,

      request: {
        headers: {
          "content-type": req.get("content-type"),
          "user-agent": req.get("user-agent")
        },
        params: req.params,
        query: req.query,
        body: req.body
      },

      response: {
        statusCode: res.statusCode,
        body: responseBody
      },

      responseTimeMs: Date.now() - startTime,
      userAgent: req.get("User-Agent") || "unknown"
    };

    console.log("\n========== API HIT ==========");
    console.log(JSON.stringify(hitData, null, 2));
    console.log("=============================\n");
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
