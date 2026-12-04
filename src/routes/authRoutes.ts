import express from "express";
import {register, login, refreshToken, logout, getProfile} from "../controllers/authController.js";
import {verifyToken, verifyAdmin} from "../middleware/authMiddleware.js";

const router = express.Router();

// Public APIs
router.post("/register", register);
router.post("/login", login);
router.post("/refresh-token", refreshToken);
router.post("/logout", logout);

// Protected APIs
router.get("/profile", verifyToken, getProfile);

// Admin only API
router.get("/admin", verifyToken, verifyAdmin, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome Admin!"
    });
});

export default router;