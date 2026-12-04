import express from "express";

import {
    getAllSubcategories,
    getSubcategoryById,
    getSubcategoryBySlug,
    createSubcategory,
    updateSubcategory,
    deleteSubcategory
} from "../controllers/subcategoryController.js";

import {
    verifyToken,
    verifyAdmin
} from "../middleware/authMiddleware.js";

const router = express.Router();

// PUBLIC ROUTES
router.get("/", getAllSubcategories);
router.get("/slug/:slug", getSubcategoryBySlug);
router.get("/:id", getSubcategoryById);

// PRIVATE ROUTES - ADMIN ONLY
router.post("/", verifyToken, verifyAdmin, createSubcategory);
router.put("/:id", verifyToken, verifyAdmin, updateSubcategory);
router.delete("/:id", verifyToken, verifyAdmin, deleteSubcategory);

export default router;