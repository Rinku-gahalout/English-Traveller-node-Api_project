
import type { Request, Response } from "express";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import db from "../config/database.js";
import {
    generateAccessToken,
    generateRefreshToken,
    hashToken
} from "../utils/token.js";
import type { JwtPayload, AuthRequest, User } from "../types/auth.js";


// REGISTER API
export const register = async (req: Request, res: Response) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const normalizedEmail = String(email).trim().toLowerCase();

        const [existingUsers] = await db.execute<RowDataPacket[]>(
            "SELECT id FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO users (name, email, password, role)
             VALUES (?, ?, ?, ?)`,
            [String(name).trim(), normalizedEmail, hashedPassword, "user"]
        );

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            user: {
                id: result.insertId,
                name: String(name).trim(),
                email: normalizedEmail,
                role: "user"
            }
        });

    } catch (error) {
        console.error("Register Error:", error);

        return res.status(500).json({
            success: false,
            message: "Registration failed"
        });
    }
};


// LOGIN API
export const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const normalizedEmail = String(email).trim().toLowerCase();

        const [users] = await db.execute<(User & RowDataPacket)[]>(
            `SELECT id, name, email, password, role
             FROM users WHERE email = ?`,
            [normalizedEmail]
        );

        const user = users[0];

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isValidPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const tokenPayload = {
            id: user.id,
            email: user.email,
            role: user.role
        };

        const accessToken = generateAccessToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload);

        // Save hashed refresh token in remember_token column
        await db.execute(
            "UPDATE users SET remember_token = ? WHERE id = ?",
            [hashToken(refreshToken), user.id]
        );

        return res.status(200).json({
            success: true,
            message: "Login successful",
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};


// REFRESH TOKEN API
export const refreshToken = async (req: Request, res: Response) => {
    try {
        const { refreshToken: token } = req.body;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Refresh token required"
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_REFRESH_SECRET!
        ) as JwtPayload;

        if (decoded.tokenType !== "refresh") {
            return res.status(401).json({
                success: false,
                message: "Invalid refresh token"
            });
        }

        const [users] = await db.execute<(User & RowDataPacket)[]>(
            `SELECT id, name, email, password, role, remember_token
             FROM users WHERE id = ?`,
            [decoded.id]
        );

        const user = users[0];

        if (!user || user.remember_token !== hashToken(token)) {
            return res.status(401).json({
                success: false,
                message: "Refresh token revoked or invalid"
            });
        }

        const tokenPayload = {
            id: user.id,
            email: user.email,
            role: user.role
        };

        const newAccessToken = generateAccessToken(tokenPayload);
        const newRefreshToken = generateRefreshToken(tokenPayload);

        // Rotate refresh token: old one becomes invalid
        await db.execute(
            "UPDATE users SET remember_token = ? WHERE id = ?",
            [hashToken(newRefreshToken), user.id]
        );

        return res.status(200).json({
            success: true,
            message: "Token refreshed successfully",
            accessToken: newAccessToken,
            refreshToken: newRefreshToken
        });

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired refresh token"
        });
    }
};


// LOGOUT API
export const logout = async (req: Request, res: Response) => {
    try {
        const { refreshToken: token } = req.body;

        if (!token) {
            return res.status(400).json({
                success: false,
                message: "Refresh token required"
            });
        }

        // Only invalidate the matching refresh token
        const [result] = await db.execute<ResultSetHeader>(
            `UPDATE users
             SET remember_token = NULL
             WHERE remember_token = ?`,
            [hashToken(token)]
        );

        if (result.affectedRows === 0) {
            return res.status(401).json({
                success: false,
                message: "Refresh token already invalid or revoked"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });

    } catch (error) {
        console.error("Logout Error:", error);

        return res.status(500).json({
            success: false,
            message: "Logout failed"
        });
    }
};


// GET LOGGED-IN USER PROFILE
export const getProfile = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }

        const [users] = await db.execute<RowDataPacket[]>(
            `SELECT id, name, email, role, created_at
             FROM users WHERE id = ?`,
            [userId]
        );

        if (!users[0]) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            user: users[0]
        });

    } catch (error) {
        console.error("Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to get profile"
        });
    }
};
