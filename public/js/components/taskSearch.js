class TaskSearch {
    constructor() {
        this.container = document.getElementById('app-content');
        this.lastQuery = '';
        this.lastResult = null;
        this.isSearching = false;
    }

    render() {
        document.getElementById('page-title').innerText = 'Task Search';

        this.container.innerHTML = `
            <div class="task-search-container">
                <div class="glass-panel task-search-panel">
                    <div style="margin-bottom: 20px;">
                        <h2 style="font-size: 1.35rem; margin-bottom: 6px; display: flex; align-items: center; gap: 10px;">
                            <i class='bx bx-search-alt' style="color: var(--primary-color);"></i>
                            Search CS-Work Task by ID
                        </h2>
                        <p style="color: var(--text-muted); font-size: 0.92rem;">
                            Searches task and subtask folders inside <code>/home/kritik/GITHUB/CS-Work/</code> by ClickUp Task ID.
                        </p>
                    </div>

                    <form id="task-search-form" class="task-search-bar">
                        <input
                            type="text"
                            id="task-search-input"
                            class="form-control"
                            value="${api.escapeHtml(this.lastQuery)}"
                            placeholder="Enter Task ID (e.g., 868k28rhv or #868k28rhv)"
                            autocomplete="off"
                            required
                        >
                        <button type="submit" class="btn btn-primary" id="btn-task-search">
                            <i class='bx bx-search'></i> Search
                        </button>
                        <button
                            type="button"
                            class="btn btn-secondary"
                            id="btn-task-clear"
                            title="Clear search"
                            style="display: ${this.lastResult || this.lastQuery ? 'inline-flex' : 'none'};"
                        >
                            <i class='bx bx-x'></i> Clear
                        </button>
                    </form>
                </div>

                <div id="task-search-result" style="margin-top: 24px;">
                    ${this.renderResultMarkup()}
                </div>
            </div>
        `;

        const form = document.getElementById('task-search-form');
        const input = document.getElementById('task-search-input');
        const clearBtn = document.getElementById('btn-task-clear');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleSearch();
            });
        }
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.resetSearch());
        }
        if (input) {
            input.addEventListener('input', () => this.updateClearButtonVisibility());
            this.updateClearButtonVisibility();
            input.focus();
        }
    }

    updateClearButtonVisibility() {
        const input = document.getElementById('task-search-input');
        const clearBtn = document.getElementById('btn-task-clear');
        if (!input || !clearBtn) return;
        const shouldShow = Boolean(this.lastResult || input.value.length > 0);
        clearBtn.style.display = shouldShow ? 'inline-flex' : 'none';
    }

    resetSearch() {
        this.lastQuery = '';
        this.lastResult = null;
        const input = document.getElementById('task-search-input');
        const resultEl = document.getElementById('task-search-result');
        if (input) {
            input.value = '';
            input.focus();
        }
        this.updateClearButtonVisibility();
        if (resultEl) {
            resultEl.innerHTML = this.renderResultMarkup();
        }
    }

    async handleSearch() {
        const input = document.getElementById('task-search-input');
        const btn = document.getElementById('btn-task-search');
        const resultEl = document.getElementById('task-search-result');
        if (!input || !btn || !resultEl || this.isSearching) return;

        const query = input.value.trim();
        if (!query) {
            app.showToast('Please enter a task ID', 'error');
            return;
        }

        this.lastQuery = query;
        this.isSearching = true;
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Searching...`;

        try {
            this.lastResult = await api.searchCsWorkTask(query);
            resultEl.innerHTML = this.renderResultMarkup();
        } catch (error) {
            this.lastResult = { found: false, message: error.message || 'Search failed.' };
            resultEl.innerHTML = this.renderResultMarkup();
            app.showToast(error.message, 'error');
        } finally {
            this.isSearching = false;
            btn.disabled = false;
            btn.innerHTML = originalHtml;
            this.updateClearButtonVisibility();
        }
    }

    renderResultMarkup() {
        if (!this.lastResult) {
            return `
                <div class="glass-panel task-search-empty">
                    <i class='bx bx-folder-search' style="font-size: 2.5rem; color: var(--text-muted); opacity: 0.6;"></i>
                    <p style="color: var(--text-muted); margin-top: 10px;">Enter a task ID above and click <strong>Search</strong>.</p>
                </div>
            `;
        }

        if (!this.lastResult.found) {
            return `
                <div class="glass-panel task-not-found">
                    <i class='bx bx-error-circle' style="font-size: 2.5rem; color: var(--danger-color);"></i>
                    <h3 style="margin-top: 12px; color: var(--text-main);">Task Not Found</h3>
                    <p style="color: var(--text-muted); margin-top: 6px;">
                        ${api.escapeHtml(this.lastResult.message || 'No matching task folder found in /home/kritik/GITHUB/CS-Work/.')}
                    </p>
                </div>
            `;
        }

        const r = this.lastResult;
        const parent = r.parentTask || r;
        const isSubtask = r.matchType === 'subtask' && r.subtask;

        return `
            <div class="glass-panel task-result-card">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap;">
                    <div style="flex: 1; min-width: 260px;">
                        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px;">
                            <span class="badge badge-completed">${api.escapeHtml((r.client || 'cs-work').toUpperCase())}</span>
                            <span class="badge" style="background: rgba(255,255,255,0.08); color: var(--text-main); font-family: monospace;">#${api.escapeHtml(r.taskId)}</span>
                            ${r.status ? `<span class="badge badge-active">${api.escapeHtml(r.status)}</span>` : ''}
                            ${isSubtask ? `<span class="badge badge-hold">Subtask Match</span>` : ''}
                        </div>
                        <h3 style="font-size: 1.25rem; margin-bottom: 8px; color: var(--text-main);">
                            ${api.escapeHtml(parent.title || r.title)}
                        </h3>
                        ${isSubtask ? `
                            <div class="task-subtask-box">
                                <div style="font-size: 0.8rem; color: var(--warning-color); font-weight: 600; margin-bottom: 4px;">
                                    Matched Subtask (#${api.escapeHtml(r.subtask.taskId)})
                                </div>
                                <div style="font-size: 0.92rem; color: var(--text-main);">
                                    ${api.escapeHtml(r.subtask.title)}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>

                <div class="task-folder-row">
                    <div style="min-width: 0; flex: 1;">
                        <div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px;">
                            Task Folder Path
                        </div>
                        <code class="task-folder-path">${api.escapeHtml(r.folderPath)}</code>
                    </div>
                    <button type="button" class="btn btn-icon" onclick="taskSearch.copyFolderPath()" title="Copy Folder Path">
                        <i class='bx bx-copy'></i>
                    </button>
                </div>

                <div class="task-open-actions">
                    <button type="button" class="btn btn-secondary" onclick="taskSearch.openInIde('vscode', this)">
                        <i class='bx bx-code-block'></i> Open in VS Code
                    </button>
                    <button type="button" class="btn btn-primary" onclick="taskSearch.openInIde('antigravity', this)">
                        <i class='bx bx-code-alt'></i> Open in Antigravity
                    </button>
                </div>
            </div>
        `;
    }

    async copyFolderPath() {
        const folderPath = this.lastResult?.folderPath;
        if (!folderPath) return;
        try {
            await navigator.clipboard.writeText(folderPath);
            app.showToast('Folder path copied to clipboard!');
        } catch {
            app.showToast('Failed to copy folder path', 'error');
        }
    }

    async openInIde(ide, btnEl) {
        const folderPath = this.lastResult?.folderPath;
        if (!folderPath) {
            app.showToast('No task folder selected', 'error');
            return;
        }

        const originalHtml = btnEl.innerHTML;
        btnEl.disabled = true;
        btnEl.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Opening...`;

        try {
            const options = ide === 'antigravity'
                ? { reuseWindow: true }
                : { newWindow: true };
            await api.openIDE(ide, folderPath, options);
            const label = ide === 'vscode' ? 'VS Code (new window)' : 'Antigravity (current window)';
            app.showToast(`Opening task folder in ${label}...`, 'success');
        } catch (error) {
            app.showToast(error.message, 'error');
        } finally {
            btnEl.disabled = false;
            btnEl.innerHTML = originalHtml;
        }
    }
}

const taskSearch = new TaskSearch();
