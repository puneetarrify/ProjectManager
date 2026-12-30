const express = require('express');
const router = express.Router();
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

const TEMP_ROOT = path.join(os.tmpdir(), 'projectmanager-file-viewer');
const LO_PROFILE_DIR = path.join(os.tmpdir(), 'projectmanager-lo-profile');
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

// In-memory metadata index (also recoverable by scanning folder if needed)
const fileIndex = new Map();

// Serialize LibreOffice conversions to avoid concurrent profile lock conflicts
let conversionQueue = Promise.resolve();

const MIME_MAP = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.docm': 'application/vnd.ms-word.document.macroEnabled.12',
    '.dot': 'application/msword',
    '.dotx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.template',
    '.odt': 'application/vnd.oasis.opendocument.text',
    '.rtf': 'application/rtf',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.xlsm': 'application/vnd.ms-excel.sheet.macroEnabled.12',
    '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.pptm': 'application/vnd.ms-powerpoint.presentation.macroEnabled.12',
    '.odp': 'application/vnd.oasis.opendocument.presentation',
    '.csv': 'text/csv; charset=utf-8',
    '.tsv': 'text/tab-separated-values; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.log': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.markdown': 'text/markdown; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.yaml': 'text/yaml; charset=utf-8',
    '.yml': 'text/yaml; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.ts': 'text/plain; charset=utf-8',
    '.jsx': 'text/plain; charset=utf-8',
    '.tsx': 'text/plain; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.sql': 'text/plain; charset=utf-8',
    '.soql': 'text/plain; charset=utf-8',
    '.py': 'text/plain; charset=utf-8',
    '.java': 'text/plain; charset=utf-8',
    '.cls': 'text/plain; charset=utf-8',
    '.trigger': 'text/plain; charset=utf-8',
    '.apex': 'text/plain; charset=utf-8',
    '.sh': 'text/plain; charset=utf-8',
    '.ini': 'text/plain; charset=utf-8',
    '.env': 'text/plain; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.bmp': 'image/bmp',
    '.ico': 'image/x-icon',
    '.avif': 'image/avif',
    '.tif': 'image/tiff',
    '.tiff': 'image/tiff',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.ogv': 'video/ogg',
    '.mov': 'video/quicktime',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.flac': 'audio/flac'
};

const OFFICE_EXTS = new Set([
    '.doc', '.docx', '.docm', '.dot', '.dotx', '.odt', '.rtf',
    '.xls', '.xlsx', '.xlsm', '.ods',
    '.ppt', '.pptx', '.pptm', '.odp'
]);

const IMAGE_EXTS = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico', '.avif'
]);

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.ogv']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac']);
const HTML_EXTS = new Set(['.html', '.htm']);
const MARKDOWN_EXTS = new Set(['.md', '.markdown']);
const TABLE_EXTS = new Set(['.csv', '.tsv']);
const TEXT_EXTS = new Set([
    '.txt', '.log', '.xml', '.json', '.yaml', '.yml',
    '.js', '.mjs', '.ts', '.jsx', '.tsx', '.css', '.sql', '.soql',
    '.py', '.java', '.cls', '.trigger', '.apex', '.sh', '.ini', '.env',
    '.c', '.cpp', '.h', '.go', '.rs', '.rb', '.php', '.properties', '.toml', '.gitignore'
]);

function ensureDirs() {
    fs.mkdirSync(TEMP_ROOT, { recursive: true });
    fs.mkdirSync(LO_PROFILE_DIR, { recursive: true });
}

function sanitizeFilename(name) {
    const base = path.basename(String(name || 'document'));
    // Remove control chars and path separators while preserving readable name & extension
    const cleaned = base.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
    return cleaned || 'document';
}

function classifyExtension(ext) {
    const lower = ext.toLowerCase();
    if (lower === '.pdf') return { category: 'pdf', needsConversion: false };
    if (OFFICE_EXTS.has(lower)) return { category: 'office', needsConversion: true };
    if (IMAGE_EXTS.has(lower)) return { category: 'image', needsConversion: false };
    if (VIDEO_EXTS.has(lower)) return { category: 'video', needsConversion: false };
    if (AUDIO_EXTS.has(lower)) return { category: 'audio', needsConversion: false };
    if (HTML_EXTS.has(lower)) return { category: 'html', needsConversion: false };
    if (MARKDOWN_EXTS.has(lower)) return { category: 'markdown', needsConversion: false };
    if (TABLE_EXTS.has(lower)) return { category: 'csv', needsConversion: false };
    if (TEXT_EXTS.has(lower)) return { category: 'text', needsConversion: false };
    return { category: 'other', needsConversion: false };
}

function detectBinary(cmd) {
    return new Promise((resolve) => {
        execFile('which', [cmd], (err, stdout) => {
            if (err || !stdout.trim()) return resolve(null);
            resolve(stdout.trim().split('\n')[0]);
        });
    });
}

let cachedCapabilities = null;
async function getCapabilities() {
    if (cachedCapabilities) return cachedCapabilities;
    const soffice = await detectBinary('soffice') || await detectBinary('libreoffice');
    const xdgOpen = await detectBinary('xdg-open');
    cachedCapabilities = {
        libreOfficeAvailable: Boolean(soffice),
        sofficePath: soffice,
        nativeOpenAvailable: Boolean(xdgOpen),
        xdgOpenPath: xdgOpen
    };
    return cachedCapabilities;
}

async function cleanupOldEntries() {
    try {
        ensureDirs();
        const now = Date.now();
        const entries = await fsp.readdir(TEMP_ROOT, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory() || !UUID_REGEX.test(entry.name)) continue;
            const dirPath = path.join(TEMP_ROOT, entry.name);
            const stat = await fsp.stat(dirPath);
            if (now - stat.mtimeMs > MAX_AGE_MS) {
                await fsp.rm(dirPath, { recursive: true, force: true });
                fileIndex.delete(entry.name);
            }
        }
    } catch (err) {
        console.warn('File viewer cleanup warning:', err.message);
    }
}

function convertOfficeToPdf(inputPath, outDir, sofficePath) {
    const task = async () => {
        const args = [
            `--headless`,
            `-env:UserInstallation=file://${LO_PROFILE_DIR}`,
            `--convert-to`,
            `pdf`,
            `--outdir`,
            outDir,
            inputPath
        ];

        return new Promise((resolve, reject) => {
            const proc = spawn(sofficePath, args, {
                stdio: ['ignore', 'pipe', 'pipe']
            });

            let stderr = '';
            let stdout = '';
            const timer = setTimeout(() => {
                proc.kill('SIGKILL');
                reject(new Error('LibreOffice conversion timed out after 60 seconds.'));
            }, 60000);

            proc.stdout.on('data', (d) => { stdout += d.toString(); });
            proc.stderr.on('data', (d) => { stderr += d.toString(); });

            proc.on('error', (err) => {
                clearTimeout(timer);
                reject(err);
            });

            proc.on('close', (code) => {
                clearTimeout(timer);
                const parsed = path.parse(inputPath);
                const expectedPdf = path.join(outDir, `${parsed.name}.pdf`);
                if (code === 0 && fs.existsSync(expectedPdf)) {
                    return resolve(expectedPdf);
                }
                reject(new Error(stderr.trim() || stdout.trim() || `LibreOffice exited with code ${code}`));
            });
        });
    };

    conversionQueue = conversionQueue.then(task, task);
    return conversionQueue;
}

function resolveEntry(id) {
    if (!id || !UUID_REGEX.test(id)) return null;
    if (fileIndex.has(id)) {
        const item = fileIndex.get(id);
        if (fs.existsSync(item.originalPath)) return item;
        fileIndex.delete(id);
    }
    return null;
}

function encodeContentDisposition(type, filename) {
    const asciiFallback = filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, "'");
    const encoded = encodeURIComponent(filename);
    return `${type}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

// Periodically clean old temp uploads
ensureDirs();
cleanupOldEntries();

// GET /api/file-viewer/capabilities
router.get('/capabilities', async (req, res) => {
    const caps = await getCapabilities();
    res.json({
        libreOfficeAvailable: caps.libreOfficeAvailable,
        nativeOpenAvailable: caps.nativeOpenAvailable
    });
});

// POST /api/file-viewer/upload (raw binary body for zero-loss, zero-bloat uploads)
router.post(
    '/upload',
    express.raw({ type: '*/*', limit: '100mb' }),
    async (req, res) => {
        try {
            ensureDirs();
            const rawHeaderName = req.headers['x-file-name'];
            const queryName = req.query.filename;
            const decodedName = rawHeaderName
                ? decodeURIComponent(String(rawHeaderName))
                : String(queryName || 'document');

            const filename = sanitizeFilename(decodedName);
            const ext = path.extname(filename).toLowerCase();
            const body = req.body;

            if (!Buffer.isBuffer(body) || body.length === 0) {
                return res.status(400).json({ error: 'Uploaded file is empty or unreadable.' });
            }

            const id = crypto.randomUUID();
            const entryDir = path.join(TEMP_ROOT, id);
            const previewDir = path.join(entryDir, 'preview');
            await fsp.mkdir(previewDir, { recursive: true });

            const originalPath = path.join(entryDir, filename);
            await fsp.writeFile(originalPath, body);

            const { category, needsConversion } = classifyExtension(ext);
            const headerMime = req.headers['x-file-type'] ? decodeURIComponent(String(req.headers['x-file-type'])) : '';
            const mimeType = MIME_MAP[ext] || headerMime || 'application/octet-stream';

            const record = {
                id,
                filename,
                ext,
                mimeType,
                size: body.length,
                category,
                needsConversion,
                originalPath,
                entryDir,
                previewDir,
                pdfPreviewPath: null,
                createdAt: Date.now()
            };

            fileIndex.set(id, record);

            res.json({
                success: true,
                id: record.id,
                filename: record.filename,
                ext: record.ext,
                mimeType: record.mimeType,
                size: record.size,
                category: record.category,
                needsConversion: record.needsConversion,
                originalUrl: `/api/file-viewer/${record.id}/original`,
                downloadUrl: `/api/file-viewer/${record.id}/original?download=true`,
                previewUrl: `/api/file-viewer/${record.id}/preview`
            });
        } catch (error) {
            console.error('Error uploading file for viewer:', error);
            res.status(500).json({ error: error.message || 'Failed to upload file.' });
        }
    }
);

// GET /api/file-viewer/:id/original
router.get('/:id/original', (req, res) => {
    const entry = resolveEntry(req.params.id);
    if (!entry) {
        return res.status(404).json({ error: 'File not found or expired. Please upload it again.' });
    }

    const isDownload = req.query.download === 'true' || req.query.download === '1';
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader(
        'Content-Disposition',
        encodeContentDisposition(isDownload ? 'attachment' : 'inline', entry.filename)
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(entry.originalPath);
});

// GET /api/file-viewer/:id/preview
router.get('/:id/preview', async (req, res) => {
    try {
        const entry = resolveEntry(req.params.id);
        if (!entry) {
            return res.status(404).json({ error: 'File not found or expired. Please upload it again.' });
        }

        if (!entry.needsConversion) {
            res.setHeader('Content-Type', entry.mimeType);
            res.setHeader('Content-Disposition', encodeContentDisposition('inline', entry.filename));
            return res.sendFile(entry.originalPath);
        }

        // Convert Office document to lossless visual PDF preview via LibreOffice
        if (!entry.pdfPreviewPath || !fs.existsSync(entry.pdfPreviewPath)) {
            const caps = await getCapabilities();
            if (!caps.libreOfficeAvailable || !caps.sofficePath) {
                return res.status(503).json({
                    error: 'LibreOffice is not installed on this server for in-browser Office preview. You can still open or download the exact original file.'
                });
            }
            entry.pdfPreviewPath = await convertOfficeToPdf(entry.originalPath, entry.previewDir, caps.sofficePath);
        }

        const pdfName = `${path.parse(entry.filename).name}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', encodeContentDisposition('inline', pdfName));
        res.sendFile(entry.pdfPreviewPath);
    } catch (error) {
        console.error('Error generating file preview:', error);
        res.status(500).json({ error: error.message || 'Failed to render document preview.' });
    }
});

// POST /api/file-viewer/:id/open-native
router.post('/:id/open-native', async (req, res) => {
    try {
        const entry = resolveEntry(req.params.id);
        if (!entry) {
            return res.status(404).json({ error: 'File not found or expired. Please upload it again.' });
        }

        const caps = await getCapabilities();
        if (!caps.nativeOpenAvailable || !caps.xdgOpenPath) {
            return res.status(503).json({ error: 'Native OS opener (xdg-open) is not available.' });
        }

        const child = spawn(caps.xdgOpenPath, [entry.originalPath], {
            detached: true,
            stdio: 'ignore'
        });
        child.unref();

        res.json({
            success: true,
            filename: entry.filename,
            message: `Opened "${entry.filename}" in your default application.`
        });
    } catch (error) {
        console.error('Error opening file natively:', error);
        res.status(500).json({ error: error.message || 'Failed to open file in native application.' });
    }
});

// DELETE /api/file-viewer/:id
router.delete('/:id', async (req, res) => {
    const id = req.params.id;
    if (!id || !UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'Invalid file ID.' });
    }

    const entry = fileIndex.get(id);
    fileIndex.delete(id);
    const dirPath = entry ? entry.entryDir : path.join(TEMP_ROOT, id);

    try {
        await fsp.rm(dirPath, { recursive: true, force: true });
    } catch (err) {
        console.warn('Could not remove temp viewer dir:', err.message);
    }

    res.json({ success: true });
});

module.exports = router;
