const fileViewer = {
    files: [], // Array of uploaded file metadata objects
    activeId: null,
    capabilities: { libreOfficeAvailable: true, nativeOpenAvailable: true },
    capabilitiesLoaded: false,
    viewSubMode: 'preview', // 'preview' | 'source' | 'table'
    imageZoom: 1,
    imageChecker: true,
    wrapText: true,
    isFullscreen: false,
    textCache: new Map(), // id -> string
    dragCounter: 0,

    async render() {
        document.getElementById('page-title').textContent = 'File Viewer';
        const content = document.getElementById('app-content');

        if (!this.capabilitiesLoaded) {
            this.fetchCapabilities();
        }

        const html = `
            <div class="fv-container ${this.isFullscreen ? 'fv-fullscreen' : ''}" id="fv-root">
                <!-- Header / Controls -->
                <div class="glass-panel fv-header">
                    <div class="fv-header-left">
                        <h2 class="fv-title">
                            <i class='bx bx-file-find'></i>
                            File Viewer
                        </h2>
                        <p class="fv-subtitle">
                            Upload or drag &amp; drop Word (.doc, .docx), PDF, Excel, PowerPoint, images, HTML, Markdown, CSV, or code to open in their exact original format without loss.
                        </p>
                    </div>
                    <div class="fv-header-actions">
                        <button class="btn btn-primary" onclick="fileViewer.triggerUpload()" title="Upload one or more files">
                            <i class='bx bx-upload'></i> Upload File
                        </button>
                        <button class="btn btn-danger" id="fv-btn-clear" onclick="fileViewer.clearAll()" style="display: ${this.files.length > 0 ? 'inline-flex' : 'none'};">
                            <i class='bx bx-trash'></i> Clear All
                        </button>
                    </div>
                    <input type="file" id="fv-file-input" multiple style="display: none;" onchange="fileViewer.handleFiles(this.files); this.value='';">
                </div>

                <!-- File Tabs Bar (shown when >= 1 file is open) -->
                <div id="fv-tabs-bar" class="fv-tabs-bar" style="display: ${this.files.length > 0 ? 'flex' : 'none'};"></div>

                <!-- Drop Zone (shown when empty) -->
                <div class="glass-panel fv-drop-zone" id="fv-drop-zone" style="display: ${this.files.length === 0 ? 'flex' : 'none'};" onclick="fileViewer.triggerUpload()">
                    <div class="fv-drop-content">
                        <div class="fv-drop-icon">
                            <i class='bx bx-cloud-upload'></i>
                        </div>
                        <h3>Drag &amp; Drop any file here</h3>
                        <p>or click anywhere in this box to browse from your device</p>
                        <div class="fv-format-chips">
                            <span class="fv-chip fv-chip-pdf"><i class='bx bxs-file-pdf'></i> PDF</span>
                            <span class="fv-chip fv-chip-word"><i class='bx bxs-file-doc'></i> DOC / DOCX</span>
                            <span class="fv-chip fv-chip-excel"><i class='bx bxs-spreadsheet'></i> XLS / XLSX</span>
                            <span class="fv-chip fv-chip-ppt"><i class='bx bxs-slideshow'></i> PPT / PPTX</span>
                            <span class="fv-chip fv-chip-img"><i class='bx bx-image'></i> Images</span>
                            <span class="fv-chip fv-chip-code"><i class='bx bx-code-alt'></i> HTML / MD / CSV / Code</span>
                            <span class="fv-chip fv-chip-media"><i class='bx bx-film'></i> Audio / Video</span>
                        </div>
                    </div>
                </div>

                <!-- Active Viewer Stage -->
                <div id="fv-stage-wrapper" class="glass-panel fv-stage-wrapper" style="display: ${this.files.length > 0 ? 'flex' : 'none'};">
                    <div id="fv-toolbar" class="fv-toolbar"></div>
                    <div id="fv-viewer-body" class="fv-viewer-body"></div>
                </div>

                <!-- Drag Overlay when dragging over the active viewer -->
                <div id="fv-drag-overlay" class="fv-drag-overlay" style="display: none;">
                    <div class="fv-drag-overlay-box">
                        <i class='bx bx-cloud-upload'></i>
                        <h3>Drop file to open in its original format</h3>
                    </div>
                </div>
            </div>
        `;

        content.innerHTML = html;
        this.bindGlobalDrop();
        this.updateUI();
    },

    async fetchCapabilities() {
        try {
            const resp = await fetch('/api/file-viewer/capabilities');
            if (resp.ok) {
                this.capabilities = await resp.json();
                this.capabilitiesLoaded = true;
            }
        } catch (err) {
            console.warn('Could not load file viewer capabilities:', err);
        }
    },

    triggerUpload() {
        const input = document.getElementById('fv-file-input');
        if (input) input.click();
    },

    bindGlobalDrop() {
        const root = document.getElementById('fv-root');
        if (!root) return;

        const showOverlay = () => {
            const overlay = document.getElementById('fv-drag-overlay');
            const dropZone = document.getElementById('fv-drop-zone');
            if (this.files.length > 0 && overlay) {
                overlay.style.display = 'flex';
            } else if (dropZone) {
                dropZone.classList.add('dragover');
            }
        };

        const hideOverlay = () => {
            const overlay = document.getElementById('fv-drag-overlay');
            const dropZone = document.getElementById('fv-drop-zone');
            if (overlay) overlay.style.display = 'none';
            if (dropZone) dropZone.classList.remove('dragover');
        };

        root.addEventListener('dragenter', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            e.preventDefault();
            e.stopPropagation();
            this.dragCounter++;
            showOverlay();
        });

        root.addEventListener('dragover', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
        });

        root.addEventListener('dragleave', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            e.preventDefault();
            e.stopPropagation();
            this.dragCounter = Math.max(0, this.dragCounter - 1);
            if (this.dragCounter === 0) {
                hideOverlay();
            }
        });

        root.addEventListener('drop', (e) => {
            if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
            e.preventDefault();
            e.stopPropagation();
            this.dragCounter = 0;
            hideOverlay();
            this.handleFiles(e.dataTransfer.files);
        });
    },

    async handleFiles(fileList) {
        const files = Array.from(fileList || []);
        if (files.length === 0) return;

        let lastUploadedId = null;

        for (const file of files) {
            const tempId = `uploading-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const ext = this.getExtension(file.name);
            const placeholder = {
                id: tempId,
                filename: file.name,
                ext,
                size: file.size,
                category: 'uploading',
                uploading: true,
                error: null
            };
            this.files.push(placeholder);
            this.activeId = tempId;
            this.updateUI();

            try {
                const resp = await fetch(`/api/file-viewer/upload?filename=${encodeURIComponent(file.name)}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/octet-stream',
                        'X-File-Name': encodeURIComponent(file.name),
                        'X-File-Type': encodeURIComponent(file.type || '')
                    },
                    body: file
                });

                const data = await resp.json();
                if (!resp.ok) {
                    throw new Error(data.error || 'Upload failed');
                }

                const idx = this.files.findIndex(f => f.id === tempId);
                if (idx !== -1) {
                    this.files[idx] = { ...data, uploading: false, error: null };
                } else {
                    // User closed tab while uploading
                    this.deleteRemote(data.id);
                    continue;
                }

                if (this.activeId === tempId) {
                    this.activeId = data.id;
                    this.viewSubMode = data.category === 'csv' ? 'table' : 'preview';
                    this.imageZoom = 1;
                }
                lastUploadedId = data.id;
            } catch (err) {
                const idx = this.files.findIndex(f => f.id === tempId);
                if (idx !== -1) {
                    this.files[idx].uploading = false;
                    this.files[idx].error = err.message || 'Upload failed';
                    this.files[idx].category = 'error';
                }
                window.app?.showToast(`Failed to open "${file.name}": ${err.message}`, 'error');
            }

            this.updateUI();
        }

        if (lastUploadedId) {
            const f = this.files.find(item => item.id === lastUploadedId);
            if (f) {
                window.app?.showToast(`Opened "${f.filename}"`, 'success');
            }
        }
    },

    getActiveFile() {
        return this.files.find(f => f.id === this.activeId) || null;
    },

    selectFile(id) {
        if (this.activeId === id) return;
        this.activeId = id;
        const file = this.getActiveFile();
        this.viewSubMode = (file && file.category === 'csv') ? 'table' : 'preview';
        this.imageZoom = 1;
        this.updateUI();
    },

    closeFile(id, event) {
        if (event) event.stopPropagation();
        const idx = this.files.findIndex(f => f.id === id);
        if (idx === -1) return;

        const removed = this.files[idx];
        this.files.splice(idx, 1);
        this.textCache.delete(id);

        if (!String(id).startsWith('uploading-')) {
            this.deleteRemote(removed.id);
        }

        if (this.activeId === id) {
            const next = this.files[idx] || this.files[idx - 1] || null;
            this.activeId = next ? next.id : null;
            this.viewSubMode = (next && next.category === 'csv') ? 'table' : 'preview';
        }

        if (this.files.length === 0 && this.isFullscreen) {
            this.isFullscreen = false;
            document.getElementById('fv-root')?.classList.remove('fv-fullscreen');
        }

        this.updateUI();
    },

    clearAll() {
        for (const f of this.files) {
            if (!String(f.id).startsWith('uploading-')) {
                this.deleteRemote(f.id);
            }
        }
        this.files = [];
        this.activeId = null;
        this.textCache.clear();
        this.isFullscreen = false;
        document.getElementById('fv-root')?.classList.remove('fv-fullscreen');
        this.updateUI();
    },

    deleteRemote(id) {
        fetch(`/api/file-viewer/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    },

    async openInNativeApp(id) {
        const file = this.files.find(f => f.id === id);
        if (!file) return;
        try {
            const resp = await fetch(`/api/file-viewer/${encodeURIComponent(id)}/open-native`, {
                method: 'POST'
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || 'Could not open native app');
            window.app?.showToast(data.message || `Opened "${file.filename}" in default app`, 'success');
        } catch (err) {
            window.app?.showToast(err.message, 'error');
        }
    },

    toggleFullscreen() {
        this.isFullscreen = !this.isFullscreen;
        const root = document.getElementById('fv-root');
        if (root) root.classList.toggle('fv-fullscreen', this.isFullscreen);
        this.renderToolbar(this.getActiveFile());
    },

    setSubMode(mode) {
        this.viewSubMode = mode;
        const file = this.getActiveFile();
        this.renderToolbar(file);
        this.renderViewerBody(file);
    },

    adjustImageZoom(delta) {
        if (delta === 0) {
            this.imageZoom = 1;
        } else {
            this.imageZoom = Math.max(0.2, Math.min(5, +(this.imageZoom + delta).toFixed(2)));
        }
        const img = document.getElementById('fv-preview-img');
        const label = document.getElementById('fv-zoom-val');
        if (img) {
            img.style.transform = `scale(${this.imageZoom})`;
        }
        if (label) {
            label.textContent = `${Math.round(this.imageZoom * 100)}%`;
        }
    },

    toggleImageChecker() {
        this.imageChecker = !this.imageChecker;
        const wrap = document.getElementById('fv-image-stage');
        if (wrap) wrap.classList.toggle('fv-checker-bg', this.imageChecker);
    },

    toggleWrap() {
        this.wrapText = !this.wrapText;
        const pre = document.getElementById('fv-code-pre');
        if (pre) pre.style.whiteSpace = this.wrapText ? 'pre-wrap' : 'pre';
        this.renderToolbar(this.getActiveFile());
    },

    async copyTextContent(id) {
        const text = this.textCache.get(id);
        if (text === undefined) return;
        try {
            await navigator.clipboard.writeText(text);
            window.app?.showToast('Copied file content to clipboard', 'success');
        } catch {
            window.app?.showToast('Failed to copy content', 'error');
        }
    },

    updateUI() {
        const hasFiles = this.files.length > 0;
        const dropZone = document.getElementById('fv-drop-zone');
        const tabsBar = document.getElementById('fv-tabs-bar');
        const stageWrapper = document.getElementById('fv-stage-wrapper');
        const clearBtn = document.getElementById('fv-btn-clear');

        if (!dropZone || !tabsBar || !stageWrapper) return;

        dropZone.style.display = hasFiles ? 'none' : 'flex';
        tabsBar.style.display = hasFiles ? 'flex' : 'none';
        stageWrapper.style.display = hasFiles ? 'flex' : 'none';
        if (clearBtn) clearBtn.style.display = hasFiles ? 'inline-flex' : 'none';

        if (!hasFiles) return;

        this.renderTabs();
        const activeFile = this.getActiveFile();
        this.renderToolbar(activeFile);
        this.renderViewerBody(activeFile);
    },

    renderTabs() {
        const tabsBar = document.getElementById('fv-tabs-bar');
        if (!tabsBar) return;

        const escape = (s) => api.escapeHtml(s);
        const tabsHtml = this.files.map(f => {
            const isActive = f.id === this.activeId;
            const icon = this.getFileIcon(f.ext, f.category);
            return `
                <div class="fv-tab ${isActive ? 'active' : ''}" onclick="fileViewer.selectFile('${escape(f.id)}')" title="${escape(f.filename)}">
                    <i class='bx ${icon.cls}' style="color: ${icon.color};"></i>
                    <span class="fv-tab-name">${escape(f.filename)}</span>
                    <button class="fv-tab-close" onclick="fileViewer.closeFile('${escape(f.id)}', event)" title="Close file">
                        <i class='bx bx-x'></i>
                    </button>
                </div>
            `;
        }).join('');

        tabsBar.innerHTML = tabsHtml + `
            <button class="fv-tab-add" onclick="fileViewer.triggerUpload()" title="Add another file">
                <i class='bx bx-plus'></i>
            </button>
        `;
    },

    renderToolbar(file) {
        const toolbar = document.getElementById('fv-toolbar');
        if (!toolbar || !file) return;

        const escape = (s) => api.escapeHtml(s);
        const icon = this.getFileIcon(file.ext, file.category);
        const extBadge = (file.ext ? file.ext.replace('.', '').toUpperCase() : 'FILE');

        let modeLabel = 'Original Format';
        let modeBadgeClass = 'fv-badge-native';
        if (file.needsConversion) {
            modeLabel = 'Exact Layout Preview (LibreOffice)';
            modeBadgeClass = 'fv-badge-office';
        } else if (file.category === 'uploading') {
            modeLabel = 'Uploading...';
            modeBadgeClass = 'fv-badge-muted';
        } else if (file.category === 'error') {
            modeLabel = 'Error';
            modeBadgeClass = 'fv-badge-error';
        }

        // Context-specific controls
        let extraControls = '';
        if (!file.uploading && file.category !== 'error') {
            if (file.category === 'html' || file.category === 'markdown') {
                extraControls = `
                    <div class="fv-segmented">
                        <button class="${this.viewSubMode === 'preview' ? 'active' : ''}" onclick="fileViewer.setSubMode('preview')">
                            <i class='bx bx-show'></i> Preview
                        </button>
                        <button class="${this.viewSubMode === 'source' ? 'active' : ''}" onclick="fileViewer.setSubMode('source')">
                            <i class='bx bx-code-alt'></i> Source
                        </button>
                    </div>
                `;
            } else if (file.category === 'csv') {
                extraControls = `
                    <div class="fv-segmented">
                        <button class="${this.viewSubMode === 'table' ? 'active' : ''}" onclick="fileViewer.setSubMode('table')">
                            <i class='bx bx-table'></i> Table
                        </button>
                        <button class="${this.viewSubMode === 'source' ? 'active' : ''}" onclick="fileViewer.setSubMode('source')">
                            <i class='bx bx-code-alt'></i> Raw
                        </button>
                    </div>
                `;
            } else if (file.category === 'image') {
                extraControls = `
                    <div class="fv-zoom-controls">
                        <button class="fv-icon-btn" onclick="fileViewer.adjustImageZoom(-0.25)" title="Zoom Out"><i class='bx bx-minus'></i></button>
                        <span id="fv-zoom-val" class="fv-zoom-val">${Math.round(this.imageZoom * 100)}%</span>
                        <button class="fv-icon-btn" onclick="fileViewer.adjustImageZoom(0.25)" title="Zoom In"><i class='bx bx-plus'></i></button>
                        <button class="fv-icon-btn" onclick="fileViewer.adjustImageZoom(0)" title="Reset Zoom"><i class='bx bx-reset'></i></button>
                        <button class="fv-icon-btn" onclick="fileViewer.toggleImageChecker()" title="Toggle Transparency Grid"><i class='bx bx-grid'></i></button>
                    </div>
                `;
            } else if (file.category === 'text') {
                extraControls = `
                    <button class="btn btn-secondary fv-sm-btn" onclick="fileViewer.toggleWrap()" title="Toggle Line Wrap">
                        <i class='bx bx-text'></i> ${this.wrapText ? 'No Wrap' : 'Wrap'}
                    </button>
                    <button class="btn btn-secondary fv-sm-btn" onclick="fileViewer.copyTextContent('${escape(file.id)}')" title="Copy Content">
                        <i class='bx bx-copy'></i> Copy
                    </button>
                `;
            }
        }

        const actionButtons = (!file.uploading && file.category !== 'error') ? `
            <button class="btn btn-secondary fv-sm-btn" onclick="fileViewer.openInNativeApp('${escape(file.id)}')" title="Open exact untouched file in your OS default application (Word / LibreOffice / PDF Viewer / etc.)">
                <i class='bx bx-window-open'></i> Open in App
            </button>
            <a class="btn btn-secondary fv-sm-btn" href="${escape(file.previewUrl)}" target="_blank" rel="noopener" title="Open preview in new browser tab">
                <i class='bx bx-link-external'></i> New Tab
            </a>
            <a class="btn btn-primary fv-sm-btn" href="${escape(file.downloadUrl)}" download="${escape(file.filename)}" title="Download exact original file">
                <i class='bx bx-download'></i> Download Original
            </a>
            <button class="fv-icon-btn" onclick="fileViewer.toggleFullscreen()" title="${this.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}">
                <i class='bx ${this.isFullscreen ? 'bx-exit-fullscreen' : 'bx-fullscreen'}'></i>
            </button>
        ` : '';

        toolbar.innerHTML = `
            <div class="fv-file-meta">
                <i class='bx ${icon.cls}' style="color: ${icon.color}; font-size: 1.5rem;"></i>
                <div class="fv-meta-text">
                    <div class="fv-meta-title">${escape(file.filename)}</div>
                    <div class="fv-meta-sub">
                        <span class="fv-ext-pill">${escape(extBadge)}</span>
                        <span>${this.formatBytes(file.size)}</span>
                        <span class="fv-mode-badge ${modeBadgeClass}">${modeLabel}</span>
                    </div>
                </div>
            </div>
            <div class="fv-toolbar-actions">
                ${extraControls}
                ${actionButtons}
            </div>
        `;
    },

    async renderViewerBody(file) {
        const body = document.getElementById('fv-viewer-body');
        if (!body || !file) return;

        const escape = (s) => api.escapeHtml(s);

        if (file.uploading) {
            body.innerHTML = `
                <div class="fv-center-state">
                    <i class='bx bx-loader-alt bx-spin' style="font-size: 2.5rem; color: var(--primary-color);"></i>
                    <p>Uploading <strong>${escape(file.filename)}</strong>...</p>
                </div>
            `;
            return;
        }

        if (file.category === 'error') {
            body.innerHTML = `
                <div class="fv-center-state">
                    <i class='bx bx-error-circle' style="font-size: 2.5rem; color: var(--danger-color);"></i>
                    <p style="color: var(--danger-color);">${escape(file.error || 'Could not open this file.')}</p>
                </div>
            `;
            return;
        }

        // PDF & Office Documents (exact layout preview in browser PDF viewer)
        if (file.category === 'pdf' || file.category === 'office') {
            if (file.category === 'office') {
                body.innerHTML = `
                    <div class="fv-center-state" id="fv-office-loader">
                        <i class='bx bx-loader-alt bx-spin' style="font-size: 2.5rem; color: var(--primary-color);"></i>
                        <h3>Preparing lossless preview for ${escape(file.filename)}</h3>
                        <p style="color: var(--text-muted); font-size: 0.9rem;">Rendering exact document layout via LibreOffice — your original file remains completely untouched.</p>
                    </div>
                `;

                try {
                    const resp = await fetch(file.previewUrl);
                    if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        throw new Error(errData.error || 'Could not render Office preview.');
                    }
                    // Verify file is still active before injecting iframe
                    if (this.activeId !== file.id) return;
                    const blob = await resp.blob();
                    const blobUrl = URL.createObjectURL(blob);
                    body.innerHTML = `<iframe class="fv-iframe" src="${blobUrl}#toolbar=1&navpanes=1" title="${escape(file.filename)}"></iframe>`;
                } catch (err) {
                    if (this.activeId !== file.id) return;
                    body.innerHTML = `
                        <div class="fv-center-state">
                            <i class='bx bx-info-circle' style="font-size: 2.8rem; color: var(--warning-color);"></i>
                            <h3>In-browser preview unavailable</h3>
                            <p style="color: var(--text-muted); max-width: 480px;">${escape(err.message)}</p>
                            <div style="display: flex; gap: 12px; margin-top: 8px; flex-wrap: wrap; justify-content: center;">
                                <button class="btn btn-primary" onclick="fileViewer.openInNativeApp('${escape(file.id)}')">
                                    <i class='bx bx-window-open'></i> Open Original in Default App
                                </button>
                                <a class="btn btn-secondary" href="${escape(file.downloadUrl)}" download="${escape(file.filename)}">
                                    <i class='bx bx-download'></i> Download Original
                                </a>
                            </div>
                        </div>
                    `;
                }
                return;
            }

            // Native PDF
            body.innerHTML = `<iframe class="fv-iframe" src="${escape(file.previewUrl)}#toolbar=1&navpanes=1" title="${escape(file.filename)}"></iframe>`;
            return;
        }

        // Images
        if (file.category === 'image') {
            body.innerHTML = `
                <div class="fv-image-stage ${this.imageChecker ? 'fv-checker-bg' : ''}" id="fv-image-stage">
                    <img id="fv-preview-img" src="${escape(file.originalUrl)}" alt="${escape(file.filename)}" style="transform: scale(${this.imageZoom});" />
                </div>
            `;
            return;
        }

        // Video
        if (file.category === 'video') {
            body.innerHTML = `
                <div class="fv-media-stage">
                    <video controls class="fv-video" src="${escape(file.originalUrl)}"></video>
                </div>
            `;
            return;
        }

        // Audio
        if (file.category === 'audio') {
            body.innerHTML = `
                <div class="fv-center-state">
                    <i class='bx bx-music' style="font-size: 3.5rem; color: var(--primary-color);"></i>
                    <h3>${escape(file.filename)}</h3>
                    <audio controls src="${escape(file.originalUrl)}" style="width: min(520px, 90%); margin-top: 8px;"></audio>
                </div>
            `;
            return;
        }

        // HTML
        if (file.category === 'html' && this.viewSubMode === 'preview') {
            body.innerHTML = `<iframe class="fv-iframe fv-html-iframe" sandbox="allow-scripts allow-same-origin" src="${escape(file.originalUrl)}" title="${escape(file.filename)}"></iframe>`;
            return;
        }

        // Text-based categories (source HTML, Markdown, CSV, Text/Code)
        if (['text', 'html', 'markdown', 'csv'].includes(file.category)) {
            let text = this.textCache.get(file.id);
            if (text === undefined) {
                body.innerHTML = `
                    <div class="fv-center-state">
                        <i class='bx bx-loader-alt bx-spin' style="font-size: 2rem; color: var(--primary-color);"></i>
                        <p>Loading file content...</p>
                    </div>
                `;
                try {
                    const resp = await fetch(file.originalUrl);
                    text = await resp.text();
                    this.textCache.set(file.id, text);
                    if (this.activeId !== file.id) return;
                } catch (err) {
                    body.innerHTML = `<div class="fv-center-state"><p style="color: var(--danger-color);">Failed to load text content.</p></div>`;
                    return;
                }
            }

            if (file.category === 'markdown' && this.viewSubMode === 'preview') {
                const rendered = (typeof marked !== 'undefined' && marked.parse)
                    ? marked.parse(text)
                    : `<pre>${escape(text)}</pre>`;
                body.innerHTML = `<div class="fv-markdown-stage">${rendered}</div>`;
                return;
            }

            if (file.category === 'csv' && this.viewSubMode === 'table') {
                const delimiter = file.ext === '.tsv' ? '\t' : ',';
                body.innerHTML = this.renderCsvTable(text, delimiter);
                return;
            }

            // Pretty-print JSON if valid
            let displayText = text;
            if (file.ext === '.json') {
                try {
                    displayText = JSON.stringify(JSON.parse(text), null, 2);
                } catch { /* keep raw */ }
            }

            body.innerHTML = `
                <div class="fv-code-stage">
                    <pre id="fv-code-pre" style="white-space: ${this.wrapText ? 'pre-wrap' : 'pre'};">${escape(displayText)}</pre>
                </div>
            `;
            return;
        }

        // Unknown / binary fallback
        const icon = this.getFileIcon(file.ext, file.category);
        body.innerHTML = `
            <div class="fv-center-state">
                <i class='bx ${icon.cls}' style="font-size: 4rem; color: ${icon.color};"></i>
                <h3>${escape(file.filename)}</h3>
                <p style="color: var(--text-muted); max-width: 460px;">
                    Browsers cannot natively preview <strong>${escape((file.ext || 'this').toUpperCase())}</strong> files inline. Your exact untouched original file is ready to open in your default application or download.
                </p>
                <div style="display: flex; gap: 12px; margin-top: 8px; flex-wrap: wrap; justify-content: center;">
                    <button class="btn btn-primary" onclick="fileViewer.openInNativeApp('${escape(file.id)}')">
                        <i class='bx bx-window-open'></i> Open in Default App
                    </button>
                    <a class="btn btn-secondary" href="${escape(file.downloadUrl)}" download="${escape(file.filename)}">
                        <i class='bx bx-download'></i> Download Original
                    </a>
                </div>
            </div>
        `;
    },

    renderCsvTable(text, delimiter = ',') {
        const rows = this.parseDelimited(text, delimiter);
        if (rows.length === 0) {
            return `<div class="fv-center-state"><p>Empty file.</p></div>`;
        }
        const escape = (s) => api.escapeHtml(s);
        const maxRows = 500;
        const truncated = rows.length > maxRows;
        const header = rows[0];
        const bodyRows = rows.slice(1, maxRows + 1);

        const thead = `<tr><th class="fv-row-num">#</th>${header.map(h => `<th>${escape(h)}</th>`).join('')}</tr>`;
        const tbody = bodyRows.map((row, idx) =>
            `<tr><td class="fv-row-num">${idx + 1}</td>${header.map((_, ci) => `<td>${escape(row[ci] ?? '')}</td>`).join('')}</tr>`
        ).join('');

        return `
            <div class="fv-table-stage">
                ${truncated ? `<div class="fv-table-note">Showing first ${maxRows} of ${rows.length - 1} rows. Switch to <strong>Raw</strong> or <strong>Download Original</strong> for the full file.</div>` : ''}
                <table class="fv-data-table">
                    <thead>${thead}</thead>
                    <tbody>${tbody}</tbody>
                </table>
            </div>
        `;
    },

    parseDelimited(text, delimiter) {
        const rows = [];
        let row = [];
        let field = '';
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            const next = text[i + 1];

            if (inQuotes) {
                if (ch === '"' && next === '"') {
                    field += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    field += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === delimiter) {
                    row.push(field);
                    field = '';
                } else if (ch === '\r' && next === '\n') {
                    row.push(field);
                    rows.push(row);
                    row = [];
                    field = '';
                    i++;
                } else if (ch === '\n' || ch === '\r') {
                    row.push(field);
                    rows.push(row);
                    row = [];
                    field = '';
                } else {
                    field += ch;
                }
            }
        }
        if (field.length > 0 || row.length > 0) {
            row.push(field);
            rows.push(row);
        }
        return rows.filter(r => r.some(cell => cell.trim() !== ''));
    },

    getExtension(filename) {
        const idx = String(filename || '').lastIndexOf('.');
        return idx === -1 ? '' : filename.slice(idx).toLowerCase();
    },

    formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB'];
        const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
        const val = bytes / Math.pow(1024, i);
        return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
    },

    getFileIcon(ext, category) {
        const e = (ext || '').toLowerCase();
        if (e === '.pdf') return { cls: 'bxs-file-pdf', color: '#ff6b6b' };
        if (['.doc', '.docx', '.docm', '.dot', '.dotx', '.odt', '.rtf'].includes(e)) return { cls: 'bxs-file-doc', color: '#4ea8de' };
        if (['.xls', '.xlsx', '.xlsm', '.ods', '.csv', '.tsv'].includes(e)) return { cls: 'bxs-spreadsheet', color: '#00cec9' };
        if (['.ppt', '.pptx', '.pptm', '.odp'].includes(e)) return { cls: 'bxs-slideshow', color: '#fdcb6e' };
        if (category === 'image') return { cls: 'bx-image', color: '#a29bfe' };
        if (category === 'video') return { cls: 'bx-film', color: '#fd79a8' };
        if (category === 'audio') return { cls: 'bx-music', color: '#55efc4' };
        if (category === 'html') return { cls: 'bxs-file-html', color: '#ff7675' };
        if (category === 'markdown') return { cls: 'bxs-file-md', color: '#74b9ff' };
        if (category === 'text') return { cls: 'bx-code-alt', color: '#81ecec' };
        return { cls: 'bx-file', color: '#a0a0b0' };
    }
};
