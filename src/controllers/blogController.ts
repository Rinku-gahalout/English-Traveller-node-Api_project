
import type { Request, Response } from "express";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import db from "../config/database.js";

// GET ALL PUBLISHED BLOGS
export const getAllBlogs = async (req: Request, res: Response) => {
    try {
        const language = String(req.query.language || "en");

        const [blogs] = await db.execute<RowDataPacket[]>(
            `SELECT
                id,
                language,
                category_id,
                subcategory_id,
                meta_title,
                blog_description,
                title_tag,
                meta_description,
                meta_keywords,
                image,
                alt_tag,
                is_draft,
                published_at,
                created_at,
                updated_at,
                blog_heading,
                blog_url
             FROM blogs
             WHERE is_draft = 0
               AND deleted_at IS NULL
               AND language = ?
             ORDER BY published_at DESC`,
            [language]
        );

        return res.status(200).json({
            success: true,
            total: blogs.length,
            blogs
        });

    } catch (error) {
        console.error("Get Blogs Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch blogs"
        });
    }
};


// GET SINGLE BLOG WITH FAQs
export const getBlogById = async (req: Request, res: Response) => {
    try {
        const blogId = Number(req.params.id);

        if (!Number.isSafeInteger(blogId) || blogId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid blog ID"
            });
        }

        const [blogs] = await db.execute<RowDataPacket[]>(
            `SELECT *
             FROM blogs
             WHERE id = ?
               AND is_draft = 0
               AND deleted_at IS NULL`,
            [blogId]
        );

        if (blogs.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Blog not found"
            });
        }

        const [faqs] = await db.execute<RowDataPacket[]>(
            `SELECT id, blog_id, question, answer, created_at, updated_at
             FROM blog_faqs
             WHERE blog_id = ?
             ORDER BY id ASC`,
            [blogId]
        );

        return res.status(200).json({
            success: true,
            blog: {
                ...blogs[0],
                faqs
            }
        });

    } catch (error) {
        console.error("Get Blog Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch blog"
        });
    }
};


// GET BLOG BY URL
export const getBlogByUrl = async (req: Request, res: Response) => {
    try {
        const blogUrl = String(req.params.blogUrl);

        const [blogs] = await db.execute<RowDataPacket[]>(
            `SELECT *
             FROM blogs
             WHERE blog_url = ?
               AND is_draft = 0
               AND deleted_at IS NULL
             LIMIT 1`,
            [blogUrl]
        );

        if (blogs.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Blog not found"
            });
        }

        const blog = blogs[0];

        if (!blog) {
            return res.status(404).json({
                success: false,
                message: "Blog not found"
            });
        }

        const blogId = blog.id;

        const [faqs] = await db.execute<RowDataPacket[]>(
            `SELECT id, blog_id, question, answer, created_at, updated_at
             FROM blog_faqs
             WHERE blog_id = ?
             ORDER BY id ASC`,
            [blogId]
        );

        return res.status(200).json({
            success: true,
            blog: {
                ...blogs[0],
                faqs
            }
        });

    } catch (error) {
        console.error("Get Blog By URL Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch blog"
        });
    }
};


// GET FAQs BY BLOG ID
export const getBlogFaqs = async (req: Request, res: Response) => {
    try {
        const blogId = Number(req.params.blogId);

        if (!Number.isSafeInteger(blogId) || blogId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid blog ID"
            });
        }

        const [blogs] = await db.execute<RowDataPacket[]>(
            `SELECT id
             FROM blogs
             WHERE id = ?
               AND is_draft = 0
               AND deleted_at IS NULL`,
            [blogId]
        );

        if (blogs.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Blog not found"
            });
        }

        const [faqs] = await db.execute<RowDataPacket[]>(
            `SELECT id, blog_id, question, answer, created_at, updated_at
             FROM blog_faqs
             WHERE blog_id = ?
             ORDER BY id ASC`,
            [blogId]
        );

        return res.status(200).json({
            success: true,
            total: faqs.length,
            faqs
        });

    } catch (error) {
        console.error("Get Blog FAQs Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch FAQs"
        });
    }
};


// CREATE BLOG
export const createBlog = async (req: Request, res: Response) => {
    try {
        const {
            language = "en",
            category_id,
            subcategory_id = null,
            meta_title = null,
            blog_description,
            title_tag = null,
            meta_description = null,
            meta_keywords = null,
            image = null,
            alt_tag = null,
            is_draft = 1,
            published_at = null,
            blog_heading,
            blog_url = null,
            faqs = []
        } = req.body;

        if (
            !category_id ||
            !blog_description ||
            !blog_heading
        ) {
            return res.status(400).json({
                success: false,
                message: "category_id, blog_description and blog_heading are required"
            });
        }

        if (!Array.isArray(faqs)) {
            return res.status(400).json({
                success: false,
                message: "FAQs must be an array"
            });
        }

        if (
            faqs.some(
                (faq: any) =>
                    typeof faq.question !== "string" ||
                    !faq.question.trim() ||
                    typeof faq.answer !== "string" ||
                    !faq.answer.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Every FAQ requires a question and answer"
            });
        }

        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const [result] = await connection.execute<ResultSetHeader>(
                `INSERT INTO blogs (
                    language,
                    category_id,
                    subcategory_id,
                    meta_title,
                    blog_description,
                    title_tag,
                    meta_description,
                    meta_keywords,
                    image,
                    alt_tag,
                    is_draft,
                    published_at,
                    blog_heading,
                    blog_url,
                    created_at,
                    updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
                [
                    language,
                    category_id,
                    subcategory_id,
                    meta_title,
                    blog_description,
                    title_tag,
                    meta_description,
                    meta_keywords,
                    image,
                    alt_tag,
                    is_draft ? 1 : 0,
                    published_at,
                    blog_heading,
                    blog_url
                ]
            );

            const blogId = result.insertId;

            for (const faq of faqs) {
                await connection.execute(
                    `INSERT INTO blog_faqs (
                        blog_id,
                        question,
                        answer,
                        created_at,
                        updated_at
                    ) VALUES (?, ?, ?, NOW(), NOW())`,
                    [blogId, faq.question.trim(), faq.answer.trim()]
                );
            }

            await connection.commit();

            return res.status(201).json({
                success: true,
                message: "Blog created successfully",
                blog_id: blogId
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error("Create Blog Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create blog"
        });
    }
};


// UPDATE BLOG
export const updateBlog = async (req: Request, res: Response) => {
    try {
        const blogId = Number(req.params.id);

        if (!Number.isSafeInteger(blogId) || blogId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid blog ID"
            });
        }

        const {
            language,
            category_id,
            subcategory_id,
            meta_title,
            blog_description,
            title_tag,
            meta_description,
            meta_keywords,
            image,
            alt_tag,
            is_draft,
            published_at,
            blog_heading,
            blog_url,
            faqs
        } = req.body;

        if (faqs !== undefined && !Array.isArray(faqs)) {
            return res.status(400).json({
                success: false,
                message: "FAQs must be an array"
            });
        }

        if (
            Array.isArray(faqs) &&
            faqs.some(
                (faq: any) =>
                    typeof faq.question !== "string" ||
                    !faq.question.trim() ||
                    typeof faq.answer !== "string" ||
                    !faq.answer.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Every FAQ requires a question and answer"
            });
        }

        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const [result] = await connection.execute<ResultSetHeader>(
                `UPDATE blogs SET
                    language = COALESCE(?, language),
                    category_id = COALESCE(?, category_id),
                    subcategory_id = ?,
                    meta_title = ?,
                    blog_description = COALESCE(?, blog_description),
                    title_tag = ?,
                    meta_description = ?,
                    meta_keywords = ?,
                    image = ?,
                    alt_tag = ?,
                    is_draft = COALESCE(?, is_draft),
                    published_at = ?,
                    blog_heading = COALESCE(?, blog_heading),
                    blog_url = ?,
                    updated_at = NOW()
                 WHERE id = ? AND deleted_at IS NULL`,
                [
                    language ?? null,
                    category_id ?? null,
                    subcategory_id ?? null,
                    meta_title ?? null,
                    blog_description ?? null,
                    title_tag ?? null,
                    meta_description ?? null,
                    meta_keywords ?? null,
                    image ?? null,
                    alt_tag ?? null,
                    is_draft === undefined ? null : (is_draft ? 1 : 0),
                    published_at ?? null,
                    blog_heading ?? null,
                    blog_url ?? null,
                    blogId
                ]
            );

            const [existing] = await connection.execute<RowDataPacket[]>(
                "SELECT id FROM blogs WHERE id = ? AND deleted_at IS NULL",
                [blogId]
            );

            if (existing.length === 0) {
                await connection.rollback();

                return res.status(404).json({
                    success: false,
                    message: "Blog not found"
                });
            }

            if (Array.isArray(faqs)) {
                await connection.execute(
                    "DELETE FROM blog_faqs WHERE blog_id = ?",
                    [blogId]
                );

                for (const faq of faqs) {
                    await connection.execute(
                        `INSERT INTO blog_faqs (
                            blog_id, question, answer, created_at, updated_at
                        ) VALUES (?, ?, ?, NOW(), NOW())`,
                        [faq.question.trim(), faq.answer.trim()].length === 0
                            ? []
                            : [blogId, faq.question.trim(), faq.answer.trim()]
                    );
                }
            }

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Blog updated successfully"
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error("Update Blog Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update blog"
        });
    }
};


// SOFT DELETE BLOG
export const deleteBlog = async (req: Request, res: Response) => {
    try {
        const blogId = Number(req.params.id);

        if (!Number.isSafeInteger(blogId) || blogId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid blog ID"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `UPDATE blogs
             SET deleted_at = NOW(), updated_at = NOW()
             WHERE id = ? AND deleted_at IS NULL`,
            [blogId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Blog not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Blog deleted successfully"
        });

    } catch (error) {
        console.error("Delete Blog Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete blog"
        });
    }
};
