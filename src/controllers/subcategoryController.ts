
import type { Request, Response } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import db from "../config/database.js";

// GET ALL ACTIVE SUBCATEGORIES - PUBLIC
// Optional filter: ?category_id=1
export const getAllSubcategories = async (req: Request, res: Response) => {
    try {
        const categoryId = req.query.category_id;

        let sql = `
            SELECT
                s.id,
                s.category_id,
                s.name,
                s.slug,
                s.description,
                s.meta_title,
                s.meta_description
            FROM subcategories s
            INNER JOIN categories c ON c.id = s.category_id
            WHERE s.status = 'active'
              AND c.status = 'active'
        `;

        const values: (string | number | null)[] = [];

        if (categoryId !== undefined) {
            const id = Number(categoryId);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid category ID"
                });
            }

            sql += " AND s.category_id = ?";
            values.push(id);
        }

        sql += " ORDER BY s.id DESC";

        const [subcategories] = await db.execute<RowDataPacket[]>(
            sql,
            values
        );

        return res.status(200).json({
            success: true,
            subcategories
        });

    } catch (error) {
        console.error("Get Subcategories Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch subcategories"
        });
    }
};

// GET SINGLE SUBCATEGORY BY ID - PUBLIC
export const getSubcategoryById = async (req: Request, res: Response) => {
    try {
        const subcategoryId = Number(req.params.id);

        if (!Number.isInteger(subcategoryId) || subcategoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid subcategory ID"
            });
        }

        const [subcategories] = await db.execute<RowDataPacket[]>(
            `SELECT
                s.id,
                s.category_id,
                s.name,
                s.slug,
                s.description,
                s.meta_title,
                s.meta_description
             FROM subcategories s
             INNER JOIN categories c ON c.id = s.category_id
             WHERE s.id = ?
               AND s.status = 'active'
               AND c.status = 'active'
             LIMIT 1`,
            [subcategoryId]
        );

        if (subcategories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Subcategory not found"
            });
        }

        return res.status(200).json({
            success: true,
            subcategory: subcategories[0]
        });

    } catch (error) {
        console.error("Get Subcategory Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch subcategory"
        });
    }
};

// GET SUBCATEGORY BY SLUG - PUBLIC
export const getSubcategoryBySlug = async (req: Request, res: Response) => {
    try {
        const slug = String(req.params.slug);

        const [subcategories] = await db.execute<RowDataPacket[]>(
            `SELECT
                s.id,
                s.category_id,
                s.name,
                s.slug,
                s.description,
                s.meta_title,
                s.meta_description
             FROM subcategories s
             INNER JOIN categories c ON c.id = s.category_id
             WHERE s.slug = ?
               AND s.status = 'active'
               AND c.status = 'active'
             LIMIT 1`,
            [slug]
        );

        if (subcategories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Subcategory not found"
            });
        }

        return res.status(200).json({
            success: true,
            subcategory: subcategories[0]
        });

    } catch (error) {
        console.error("Get Subcategory By Slug Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch subcategory"
        });
    }
};

// CREATE SUBCATEGORY - ADMIN ONLY
export const createSubcategory = async (req: Request, res: Response) => {
    try {
        const {
            category_id,
            name,
            slug,
            description,
            meta_title,
            meta_description,
            status
        } = req.body;

        const categoryId = Number(category_id);

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid category_id is required"
            });
        }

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

        const subcategoryStatus = status ?? "active";

        if (
            subcategoryStatus !== "active" &&
            subcategoryStatus !== "inactive"
        ) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or inactive"
            });
        }

        const [categories] = await db.execute<RowDataPacket[]>(
            `SELECT id FROM categories WHERE id = ? LIMIT 1`,
            [categoryId]
        );

        if (categories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Parent category not found"
            });
        }

        const [existing] = await db.execute<RowDataPacket[]>(
            `SELECT id FROM subcategories WHERE slug = ? LIMIT 1`,
            [slug.trim()]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Subcategory slug already exists"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO subcategories
                (
                    category_id,
                    name,
                    slug,
                    description,
                    status,
                    meta_title,
                    meta_description
                )
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                categoryId,
                name.trim(),
                slug.trim(),
                description ?? null,
                subcategoryStatus,
                meta_title ?? null,
                meta_description ?? null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Subcategory created successfully",
            subcategoryId: result.insertId
        });

    } catch (error) {
        console.error("Create Subcategory Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create subcategory"
        });
    }
};

// UPDATE SUBCATEGORY - ADMIN ONLY
export const updateSubcategory = async (req: Request, res: Response) => {
    try {
        const subcategoryId = Number(req.params.id);

        if (!Number.isInteger(subcategoryId) || subcategoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid subcategory ID"
            });
        }

        const {
            category_id,
            name,
            slug,
            description,
            meta_title,
            meta_description,
            status
        } = req.body;

        const [existing] = await db.execute<RowDataPacket[]>(
            `SELECT id FROM subcategories WHERE id = ? LIMIT 1`,
            [subcategoryId]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Subcategory not found"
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

        if (category_id !== undefined) {
            const newCategoryId = Number(category_id);

            if (!Number.isInteger(newCategoryId) || newCategoryId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid category_id"
                });
            }

            const [categories] = await db.execute<RowDataPacket[]>(
                `SELECT id FROM categories WHERE id = ? LIMIT 1`,
                [newCategoryId]
            );

            if (categories.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Parent category not found"
                });
            }
        }

        if (slug !== undefined) {
            const [duplicate] = await db.execute<RowDataPacket[]>(
                `SELECT id FROM subcategories
                 WHERE slug = ? AND id != ?
                 LIMIT 1`,
                [slug.trim(), subcategoryId]
            );

            if (duplicate.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "Subcategory slug already exists"
                });
            }
        }

        const fields: string[] = [];
        const values: (string | number | null)[] = [];

        if (category_id !== undefined) {
            fields.push("category_id = ?");
            values.push(Number(category_id));
        }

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
        values.push(subcategoryId);

        await db.execute(
            `UPDATE subcategories
             SET ${fields.join(", ")}
             WHERE id = ?`,
            values
        );

        return res.status(200).json({
            success: true,
            message: "Subcategory updated successfully"
        });

    } catch (error) {
        console.error("Update Subcategory Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update subcategory"
        });
    }
};

// DELETE SUBCATEGORY (SOFT DELETE) - ADMIN ONLY
export const deleteSubcategory = async (req: Request, res: Response) => {
    try {
        const subcategoryId = Number(req.params.id);

        if (!Number.isInteger(subcategoryId) || subcategoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid subcategory ID"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `UPDATE subcategories
             SET status = 'inactive', updated_at = NOW()
             WHERE id = ? AND status = 'active'`,
            [subcategoryId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Active subcategory not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Subcategory deactivated successfully"
        });

    } catch (error) {
        console.error("Delete Subcategory Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete subcategory"
        });
    }
};
