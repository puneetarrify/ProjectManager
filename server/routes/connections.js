const express = require('express');
const router = express.Router();
const db = require('../db');
const { execFile } = require('child_process');
const { loginWithBrowser, resolveLoginScreenUrl, openUrlInBrowser } = require('../services/sfAuth');

function findCredentialsForConnection(conn) {
    let cred = null;
    const cleanUsername = (conn.username || '').trim();
    const cleanAlias = (conn.alias || '').trim();

    if (cleanUsername) {
        cred = db.prepare('SELECT * FROM project_credentials WHERE project_id = ? AND LOWER(username) = LOWER(?)').get(conn.project_id, cleanUsername);
    }
    if (!cred && cleanAlias) {
        cred = db.prepare('SELECT * FROM project_credentials WHERE project_id = ? AND LOWER(label) = LOWER(?)').get(conn.project_id, cleanAlias);
    }
    if (!cred && cleanUsername) {
        cred = db.prepare('SELECT * FROM global_credentials WHERE LOWER(username) = LOWER(?)').get(cleanUsername);
    }
    if (!cred && cleanAlias) {
        cred = db.prepare('SELECT * FROM global_credentials WHERE LOWER(label) = LOWER(?)').get(cleanAlias);
    }
    return cred;
}

// POST Browser Web login to Salesforce CLI
router.post('/web-login', async (req, res) => {
    try {
        const result = await loginWithBrowser(req.body);
        res.json({
            success: true,
            message: `Successfully authenticated ${result.alias}${result.username ? ` (${result.username})` : ''} via browser login`,
            ...result
        });
    } catch (err) {
        console.error('Browser CLI Login error:', err);
        res.status(400).json({ error: err.message || 'Browser CLI login failed' });
    }
});

// POST open connection login screen in browser (for passkey/manual login)
router.post('/:id/open', async (req, res) => {
    try {
        const stmt = db.prepare('SELECT * FROM sfdc_connections WHERE id = ?');
        const conn = stmt.get(req.params.id);

        if (!conn) {
            return res.status(404).json({ error: 'Connection not found' });
        }

        const cred = findCredentialsForConnection(conn);
        const loginUrl = resolveLoginScreenUrl(conn, cred);

        let launched = false;
        try {
            await openUrlInBrowser(loginUrl);
            launched = true;
        } catch (launchErr) {
            console.warn('Could not launch browser automatically via xdg-open/open:', launchErr.message);
            launched = false;
        }

        res.json({ success: true, url: loginUrl, launched });
    } catch (err) {
        console.error('Error in open connection:', err);
        res.status(500).json({ error: err.message || 'Failed to open SFDC connection' });
    }
});

// POST test connection
router.post('/:id/test', (req, res) => {
    const stmt = db.prepare('SELECT alias FROM sfdc_connections WHERE id = ?');
    const row = stmt.get(req.params.id);
    
    if (!row) {
        return res.status(404).json({ error: 'Connection not found' });
    }
    
    execFile('sf', ['org', 'display', '-o', row.alias.trim(), '--json'], (error, stdout, stderr) => {
        if (error) {
            console.error('Error testing SFDC connection:', error);
            let errMsg = 'Connection configuration is not valid or session expired.';
            if (stdout) {
                try {
                    const parsed = JSON.parse(stdout);
                    if (parsed.message) errMsg = `Session invalid: ${parsed.message}`;
                } catch (e) {}
            }
            return res.status(400).json({ success: false, error: errMsg });
        }
        
        try {
            const details = JSON.parse(stdout);
            if (details.status === 0 && details.result) {
                if (details.result.connectedStatus && details.result.connectedStatus !== 'Connected') {
                    return res.status(400).json({ success: false, error: `Session status: ${details.result.connectedStatus}` });
                }
                return res.json({ success: true, message: 'Connection configuration is valid.' });
            } else {
                return res.status(400).json({ success: false, error: details.message || 'Connection configuration is not valid.' });
            }
        } catch (e) {
            return res.status(400).json({ success: false, error: 'Connection configuration is not valid.' });
        }
    });
});

// PUT update connection
router.put('/:id', (req, res) => {
    const { alias, username, org_type } = req.body;
    if (!alias || !org_type) {
        return res.status(400).json({ error: 'Alias and org_type are required' });
    }
    const stmt = db.prepare('UPDATE sfdc_connections SET alias = ?, username = ?, org_type = ? WHERE id = ?');
    const info = stmt.run(alias, username, org_type, req.params.id);
    if (info.changes === 0) {
        return res.status(404).json({ error: 'Connection not found' });
    }
    res.json({ success: true });
});

// DELETE specific connection
router.delete('/:id', (req, res) => {
    const stmt = db.prepare('DELETE FROM sfdc_connections WHERE id = ?');
    const info = stmt.run(req.params.id);
    
    if (info.changes === 0) {
        return res.status(404).json({ error: 'Connection not found' });
    }
    res.json({ success: true });
});

module.exports = router;
