
import jwt, { type SignOptions } from "jsonwebtoken";
import { createHash } from "crypto";
import type { JwtPayload } from "../types/auth.js";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

if (!ACCESS_SECRET || !REFRESH_SECRET) {
    throw new Error("JWT secrets are missing in .env");
}

const ACCESS_EXPIRES = (
    process.env.JWT_ACCESS_EXPIRES || "15m"
) as NonNullable<SignOptions["expiresIn"]>;

const REFRESH_EXPIRES = (
    process.env.JWT_REFRESH_EXPIRES || "7d"
) as NonNullable<SignOptions["expiresIn"]>;

type TokenUser = Pick<JwtPayload, "id" | "email" | "role">;

export const generateAccessToken = (user: TokenUser): string => {
    return jwt.sign(
        { ...user, tokenType: "access" },
        ACCESS_SECRET,
        { expiresIn: ACCESS_EXPIRES }
    );
};

export const generateRefreshToken = (user: TokenUser): string => {
    return jwt.sign(
        { ...user, tokenType: "refresh" },
        REFRESH_SECRET,
        { expiresIn: REFRESH_EXPIRES }
    );
};

export const hashToken = (token: string): string => {
    return createHash("sha256")
        .update(token)
        .digest("hex");
};
