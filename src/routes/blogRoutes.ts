
import express from "express";
import {getAllBlogs, getBlogById, getBlogByUrl, getBlogFaqs, createBlog, updateBlog, deleteBlog} from "../controllers/blogController.js";
import {verifyToken, verifyAdmin} from "../middleware/authMiddleware.js";

const router = express.Router();

// PUBLIC APIs - No login required
router.get("/", getAllBlogs);
router.get("/url/:blogUrl", getBlogByUrl);
router.get("/:id/faqs", getBlogFaqs);
router.get("/:id", getBlogById);

// PRIVATE APIs - Admin access token required
router.post("/", verifyToken, verifyAdmin, createBlog);
router.put("/:id", verifyToken, verifyAdmin, updateBlog);
router.delete("/:id", verifyToken, verifyAdmin, deleteBlog);

export default router;
