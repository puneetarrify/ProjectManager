const express = require('express');
const router = express.Router();
const db = require('../db');

const VALID_ITEM_TYPES = new Set(['prompt', 'command', 'snippet', 'link']);

function normalizeQuickCommandPayload(body = {}) {
    const title = String(body.title || '').trim();
    const category = String(body.category || '').trim() || 'General';
    const rawType = String(body.item_type || 'prompt').trim().toLowerCase();
    const item_type = VALID_ITEM_TYPES.has(rawType) ? rawType : null;
    const rawContent = String(body.content ?? '').replace(/\r\n/g, '\n').trim();
    let url = String(body.url || '').trim();
    const description = String(body.description || '').trim();
    const tags = String(body.tags || '').trim();
    const is_pinned = body.is_pinned ? 1 : 0;

    if (!title) {
        return { error: 'Title is required' };
    }
    if (!item_type) {
        return { error: 'Invalid item type' };
    }

    const content = rawContent || (item_type === 'link' ? url : '');
    if (!content) {
        return { error: 'Content is required' };
    }

    if (item_type === 'link' && !url) {
        url = content;
    }

    if (url && /^\s*javascript:/i.test(url)) {
        return { error: 'Invalid URL protocol' };
    }

    return {
        data: { title, category, item_type, content, url, description, tags, is_pinned }
    };
}

// GET all quick commands
router.get('/', (req, res) => {
    try {
        const items = db.prepare(`
            SELECT * FROM quick_commands
            ORDER BY sort_order ASC, id ASC
        `).all();
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST create a quick command
router.post('/', (req, res) => {
    const parsed = normalizeQuickCommandPayload(req.body);
    if (parsed.error) {
        return res.status(400).json({ error: parsed.error });
    }

    const { title, category, item_type, content, url, description, tags, is_pinned } = parsed.data;

    try {
        const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM quick_commands').get();
        const nextOrder = (maxOrderRow?.maxOrder || 0) + 1;

        const info = db.prepare(`
            INSERT INTO quick_commands (title, category, item_type, content, url, description, tags, is_pinned, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(title, category, item_type, content, url, description, tags, is_pinned, nextOrder);

        const created = db.prepare('SELECT * FROM quick_commands WHERE id = ?').get(info.lastInsertRowid);
        res.status(201).json(created);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT update a quick command
router.put('/:id', (req, res) => {
    const parsed = normalizeQuickCommandPayload(req.body);
    if (parsed.error) {
        return res.status(400).json({ error: parsed.error });
    }

    const { title, category, item_type, content, url, description, tags, is_pinned } = parsed.data;

    try {
        const info = db.prepare(`
            UPDATE quick_commands
            SET title = ?, category = ?, item_type = ?, content = ?, url = ?, description = ?, tags = ?, is_pinned = ?, updated_at = datetime('now', 'localtime')
            WHERE id = ?
        `).run(title, category, item_type, content, url, description, tags, is_pinned, req.params.id);

        if (info.changes === 0) {
            return res.status(404).json({ error: 'Quick command not found' });
        }
        const updated = db.prepare('SELECT * FROM quick_commands WHERE id = ?').get(req.params.id);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST toggle or set pin state
router.post('/:id/pin', (req, res) => {
    try {
        const existing = db.prepare('SELECT id, is_pinned FROM quick_commands WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Quick command not found' });
        }

        const nextPinned = req.body && typeof req.body.is_pinned !== 'undefined'
            ? (req.body.is_pinned ? 1 : 0)
            : (existing.is_pinned ? 0 : 1);

        db.prepare(`
            UPDATE quick_commands
            SET is_pinned = ?, updated_at = datetime('now', 'localtime')
            WHERE id = ?
        `).run(nextPinned, req.params.id);

        const updated = db.prepare('SELECT * FROM quick_commands WHERE id = ?').get(req.params.id);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST increment usage count on copy/open
router.post('/:id/use', (req, res) => {
    try {
        const info = db.prepare(`
            UPDATE quick_commands
            SET usage_count = usage_count + 1
            WHERE id = ?
        `).run(req.params.id);

        if (info.changes === 0) {
            return res.status(404).json({ error: 'Quick command not found' });
        }

        const updated = db.prepare('SELECT id, usage_count FROM quick_commands WHERE id = ?').get(req.params.id);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE a quick command
router.delete('/:id', (req, res) => {
    try {
        const info = db.prepare('DELETE FROM quick_commands WHERE id = ?').run(req.params.id);
        if (info.changes === 0) {
            return res.status(404).json({ error: 'Quick command not found' });
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
