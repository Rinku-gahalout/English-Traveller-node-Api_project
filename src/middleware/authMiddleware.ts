
import type { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { RowDataPacket } from "mysql2";

import db from "../config/database.js";

import type {
    AuthRequest
} from "../types/auth.js";

export const verifyToken = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        // Get access token from Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access token required"
            });
        }

        const token = authHeader.slice(7);

        const secret = process.env.JWT_ACCESS_SECRET;

        if (!secret) {
            return res.status(500).json({
                success: false,
                message: "JWT configuration error"
            });
        }

        // Verify access token
        const decoded = jwt.verify(token, secret);

        if (typeof decoded === "string") {
            return res.status(401).json({
                success: false,
                message: "Invalid token"
            });
        }

        // Validate JWT payload
        if (
            typeof decoded.id !== "number" ||
            typeof decoded.email !== "string" ||
            (decoded.role !== "admin" && decoded.role !== "user") ||
            decoded.tokenType !== "access"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid access token"
            });
        }

        // Check whether user still has an active refresh token
        const [users] = await db.execute<RowDataPacket[]>(
            `SELECT id
             FROM users
             WHERE id = ? AND remember_token IS NOT NULL`,
            [decoded.id]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Session expired. Please login again."
            });
        }

        // Attach authenticated user to request
        req.user = {
            id: decoded.id,
            email: decoded.email,
            role: decoded.role,
            tokenType: "access"
        };

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired access token"
        });
    }
};


// ADMIN AUTHORIZATION
export const verifyAdmin = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    if (req.user?.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Admin access required"
        });
    }

    next();
};
