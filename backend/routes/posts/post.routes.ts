import express from "express";
import multer from "multer";
import { authenticate } from "../../middleware/authenticate.js";

import {
  createPost,
  getPosts,
  getPostById,
  recordPostView,
} from "../../controllers/posts/post.controller.js";

import {
  toggleLike,
  likePost,
  unlikePost,
  sharePost,
  toggleSavePost,
  addComment,
  getComments,
  deleteComment,
} from "../../controllers/posts/likecomment.controller.js";
import { reportPost } from "../../controllers/HOD/hodcontent.controller.js";
import { editPost } from "../../controllers/posts/editPost.controller.js";
import { validatePostUploads } from "../../middleware/security/index.js";
const router = express.Router();

// Store files in memory before uploading to S3
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB per file
    files: 10,
  },
});

// Create post
router.post(
  "/",
  authenticate,
  upload.array("files", 10),
  validatePostUploads,
  createPost
);

// Get posts (smart recommended feed by default, paginated)
router.get("/", getPosts);
router.get("/feed", getPosts);
router.get("/:id", getPostById);
router.patch("/:id", authenticate, editPost);

// Record post view for recommendation feedback
router.post("/:postId/view", authenticate, recordPostView);

// Report a post for admin moderation
router.post("/:postId/report", authenticate, reportPost);


// Like / Toggle / Unlike a post
router.post("/like", authenticate, likePost);
router.post("/like/toggle", authenticate, toggleLike);
router.delete("/like", authenticate, unlikePost);

// Share a post
router.post("/share", authenticate, sharePost);
router.post("/:postId/share", authenticate, sharePost);

// Save / Bookmark a post to user's profile
router.post("/save", authenticate, toggleSavePost);
router.post("/:postId/save", authenticate, toggleSavePost);

// -----------------------------------------
// Comments
// -----------------------------------------

// List comments     body: { postId }
router.post("/comments/list", getComments);

// Add a comment     body: { postId, email, Userrole, text }
router.post("/comments", authenticate, addComment);


// Delete a comment  body: { postId, commentId, email, Userrole }
router.delete("/comments", authenticate, deleteComment);

export default router;
