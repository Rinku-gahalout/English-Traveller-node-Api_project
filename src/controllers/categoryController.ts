
import type { Request, Response } from "express";
import type {ResultSetHeader,RowDataPacket,ExecuteValues} from "mysql2";
import db from "../config/database.js";

// GET ALL ACTIVE CATEGORIES - PUBLIC
export const getAllCategories = async (req: Request, res: Response) => {
    try {
        const [categories] = await db.execute<RowDataPacket[]>(
            `SELECT
                id,
                name,
                slug,
                description,
                meta_title,
                meta_description
             FROM categories
             WHERE status = 'active'
             ORDER BY id DESC`
        );

        return res.status(200).json({
            success: true,
            categories
        });
    } catch (error) {
        console.error("Get Categories Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch categories"
        });
    }
};

// GET SINGLE CATEGORY BY ID - PUBLIC
export const getCategoryById = async (req: Request, res: Response) => {
    try {
        const categoryId = Number(req.params.id);

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID"
            });
        }

        const [categories] = await db.execute<RowDataPacket[]>(
            `SELECT
                id,
                name,
                slug,
                description,
                meta_title,
                meta_description
             FROM categories
             WHERE id = ? AND status = 'active'
             LIMIT 1`,
            [categoryId]
        );

        if (categories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        return res.status(200).json({
            success: true,
            category: categories[0]
        });
    } catch (error) {
        console.error("Get Category Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch category"
        });
    }
};

// GET CATEGORY BY SLUG - PUBLIC
export const getCategoryBySlug = async (req: Request, res: Response) => {
    try {
        const slug = String(req.params.slug);

        const [categories] = await db.execute<RowDataPacket[]>(
            `SELECT
                id,
                name,
                slug,
                description,
                meta_title,
                meta_description
             FROM categories
             WHERE slug = ? AND status = 'active'
             LIMIT 1`,
            [slug]
        );

        if (categories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        return res.status(200).json({
            success: true,
            category: categories[0]
        });
    } catch (error) {
        console.error("Get Category By Slug Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch category"
        });
    }
};

// CREATE CATEGORY - ADMIN ONLY
export const createCategory = async (req: Request, res: Response) => {
    try {
        const {
            name,
            slug,
            description,
            meta_title,
            meta_description,
            status
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof slug !== "string" ||
            !slug.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Name and slug are required"
            });
        }

        const categoryStatus = status ?? "active";

        if (!["active", "inactive"].includes(categoryStatus)) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or inactive"
            });
        }

        const [existing] = await db.execute<RowDataPacket[]>(
            `SELECT id FROM categories WHERE slug = ? LIMIT 1`,
            [slug.trim()]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Category slug already exists"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO categories
                (name, slug, description, meta_title, meta_description, status)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                name.trim(),
                slug.trim(),
                description ?? null,
                meta_title ?? null,
                meta_description ?? null,
                categoryStatus
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Category created successfully",
            categoryId: result.insertId
        });
    } catch (error) {
        console.error("Create Category Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create category"
        });
    }
};

// UPDATE CATEGORY - ADMIN ONLY
export const updateCategory = async (req: Request, res: Response) => {
    try {
        const categoryId = Number(req.params.id);

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID"
            });
        }

        const {
            name,
            slug,
            description,
            meta_title,
            meta_description,
            status
        } = req.body;

        const [existing] = await db.execute<RowDataPacket[]>(
            `SELECT id FROM categories WHERE id = ? LIMIT 1`,
            [categoryId]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        if (
            name !== undefined &&
            (typeof name !== "string" || !name.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Name cannot be empty"
            });
        }

        if (
            slug !== undefined &&
            (typeof slug !== "string" || !slug.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Slug cannot be empty"
            });
        }

        if (
            status !== undefined &&
            status !== "active" &&
            status !== "inactive"
        ) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or inactive"
            });
        }

        if (slug !== undefined) {
            const [duplicate] = await db.execute<RowDataPacket[]>(
                `SELECT id FROM categories
                 WHERE slug = ? AND id != ?
                 LIMIT 1`,
                [slug.trim(), categoryId]
            );

            if (duplicate.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "Category slug already exists"
                });
            }
        }

        const fields: string[] = [];
        const values: ExecuteValues[] = [];

        if (name !== undefined) {
            fields.push("name = ?");
            values.push(name.trim());
        }

        if (slug !== undefined) {
            fields.push("slug = ?");
            values.push(slug.trim());
        }

        if (description !== undefined) {
            fields.push("description = ?");
            values.push(description);
        }

        if (meta_title !== undefined) {
            fields.push("meta_title = ?");
            values.push(meta_title);
        }

        if (meta_description !== undefined) {
            fields.push("meta_description = ?");
            values.push(meta_description);
        }

        if (status !== undefined) {
            fields.push("status = ?");
            values.push(status);
        }

        if (fields.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one field is required to update"
            });
        }

        fields.push("updated_at = NOW()");
        values.push(categoryId);

        await db.execute(
            `UPDATE categories
             SET ${fields.join(", ")}
             WHERE id = ?`,
            values
        );

        return res.status(200).json({
            success: true,
            message: "Category updated successfully"
        });
    } catch (error) {
        console.error("Update Category Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update category"
        });
    }
};

// DELETE CATEGORY (SOFT DELETE) - ADMIN ONLY
export const deleteCategory = async (req: Request, res: Response) => {
    try {
        const categoryId = Number(req.params.id);

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `UPDATE categories
             SET status = 'inactive', updated_at = NOW()
             WHERE id = ? AND status = 'active'`,
            [categoryId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Active category not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Category deactivated successfully"
        });
    } catch (error) {
        console.error("Delete Category Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete category"
        });
    }
};
