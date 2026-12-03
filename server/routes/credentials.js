const express = require('express');
const router = express.Router();
const db = require('../db');

// PUT update specific credentials
router.put('/:id', (req, res) => {
    const label = (req.body.label || '').trim();
    const username = (req.body.username || '').trim();
    const password = (req.body.password || '').trim();
    const additional_details = (req.body.additional_details || '').trim();
    const login_url = (req.body.login_url || '').trim();
    
    try {
        const stmt = db.prepare(`
            UPDATE project_credentials 
            SET label = ?, username = ?, password = ?, additional_details = ?, login_url = ?
            WHERE id = ?
        `);
        const info = stmt.run(label, username, password, additional_details, login_url, req.params.id);
        
        if (info.changes === 0) {
            return res.status(404).json({ error: 'Credentials not found' });
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE specific credentials
router.delete('/:id', (req, res) => {
    try {
        const stmt = db.prepare('DELETE FROM project_credentials WHERE id = ?');
        const info = stmt.run(req.params.id);
        
        if (info.changes === 0) {
            return res.status(404).json({ error: 'Credentials not found' });
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
