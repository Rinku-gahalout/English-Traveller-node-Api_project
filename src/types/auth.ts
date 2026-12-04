import type { Request } from "express";

export interface JwtPayload {
    id: number;
    email: string;
    role: "admin" | "user";
    tokenType: "access" | "refresh";
}

export interface AuthRequest extends Request {
    user?: JwtPayload;
}

export interface User {
    id: number;
    name: string;
    email: string;
    password: string;
    role: "admin" | "user";
}