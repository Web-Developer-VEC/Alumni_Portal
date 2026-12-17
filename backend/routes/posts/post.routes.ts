import express from "express";
import multer from "multer";

import {
  createPost,
  getPosts,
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
const router = express.Router();

// Store files in memory before uploading to S3
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB per file
  },
});

// Create post
router.post(
  "/",
  upload.array("files"),
  createPost
);

// Get posts (smart recommended feed by default, paginated)
router.get("/", getPosts);
router.get("/feed", getPosts);

// Record post view for recommendation feedback
router.post("/:postId/view", recordPostView);


// Like / Toggle / Unlike a post
router.post("/like", likePost);
router.post("/like/toggle", toggleLike);
router.delete("/like", unlikePost);

// Share a post
router.post("/share", sharePost);
router.post("/:postId/share", sharePost);

// Save / Bookmark a post to user's profile
router.post("/save", toggleSavePost);
router.post("/:postId/save", toggleSavePost);

// -----------------------------------------
// Comments
// -----------------------------------------

// List comments     body: { postId }
router.post("/comments/list", getComments);

// Add a comment     body: { postId, email, Userrole, text }
router.post("/comments", addComment);


// Delete a comment  body: { postId, commentId, email, Userrole }
router.delete("/comments", deleteComment);

export default router;