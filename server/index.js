const express = require('express');
const cors = require('cors');
const path = require('path');

const projectRoutes = require('./routes/projects');
const connectionRoutes = require('./routes/connections');
const pathRoutes = require('./routes/paths');
const taskRoutes = require('./routes/tasks');
const credentialRoutes = require('./routes/credentials');
const globalCredentialRoutes = require('./routes/globalCredentials');
const imageConverterRoutes = require('./routes/imageConverter');
const csWorkRoutes = require('./routes/csWork');
const quickCommandRoutes = require('./routes/quickCommands');
const fileViewerRoutes = require('./routes/fileViewer');
const { openInIDE } = require('./services/ideLauncher');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/projects', projectRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/paths', pathRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/credentials', credentialRoutes);
app.use('/api/global-credentials', globalCredentialRoutes);
app.use('/api/image-converter', imageConverterRoutes);
app.use('/api/cs-work', csWorkRoutes);
app.use('/api/quick-commands', quickCommandRoutes);
app.use('/api/file-viewer', fileViewerRoutes);

app.post('/api/ide/open', async (req, res) => {
    const {
        ide = 'antigravity',
        path: targetPath = null,
        reuseWindow = false,
        newWindow = false
    } = req.body || {};
    try {
        const result = await openInIDE(targetPath, ide, {
            reuseWindow: Boolean(reuseWindow),
            newWindow: Boolean(newWindow)
        });
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error opening IDE:', error);
        res.status(error.statusCode || 500).json({ error: error.message || 'Failed to open IDE' });
    }
});

// Return JSON 404 for unmatched API routes instead of SPA HTML
app.use('/api', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Serve Frontend fallback
app.use((req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: err.message || 'Something went wrong!' });
});

app.listen(PORT, () => {
    console.log('Server is running on http://localhost:' + PORT);
});
