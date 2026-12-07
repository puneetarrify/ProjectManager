const express = require('express');
const router = express.Router();
const { findTaskInCsWork } = require('../services/csWorkSearch');

// GET /api/cs-work/tasks/search?id=<taskId>
router.get('/tasks/search', (req, res) => {
    const taskId = req.query.id;
    try {
        const result = findTaskInCsWork(taskId);
        res.json(result);
    } catch (error) {
        res.status(error.statusCode || 500).json({ error: error.message || 'Failed to search tasks' });
    }
});

module.exports = router;
