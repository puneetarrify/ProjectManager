class QuickAccess {
    constructor() {
        this.items = [];
        this.searchQuery = '';
        this.selectedCategory = 'All';
        this.sortBy = 'default';
        this.backendUnavailable = false;
        this.vars = this.loadSavedVars();
        this.categoryOrder = [
            'GitHub',
            'Timelog & Worklog',
            'Task Workflow',
            'Quick Links',
            'Blog Post'
        ];
        this.keydownBound = false;
    }

    loadSavedVars() {
        try {
            const raw = localStorage.getItem('pm_quick_access_vars');
            if (raw) {
                const parsed = JSON.parse(raw);
                return {
                    XYZ: String(parsed.XYZ || ''),
                    TITLE: String(parsed.TITLE || ''),
                    custom: (parsed.custom && typeof parsed.custom === 'object') ? parsed.custom : {}
                };
            }
        } catch {
            // Ignore malformed localStorage state
        }
        return { XYZ: '', TITLE: '', custom: {} };
    }

    saveVars() {
        try {
            localStorage.setItem('pm_quick_access_vars', JSON.stringify(this.vars));
        } catch {
            // Ignore storage quota errors
        }
    }

    getContainer() {
        return document.getElementById('app-content');
    }

    getSafeUrl(rawUrl) {
        const trimmed = String(rawUrl || '').trim();
        if (!trimmed) return '';
        if (/^https?:\/\//i.test(trimmed)) {
            return trimmed;
        }
        return '';
    }

    getCategoryIcon(category) {
        const lower = String(category || '').toLowerCase();
        if (lower.includes('git')) return 'bx-git-branch';
        if (lower.includes('time') || lower.includes('worklog')) return 'bx-time-five';
        if (lower.includes('task') || lower.includes('workflow')) return 'bx-list-check';
        if (lower.includes('link')) return 'bx-link';
        if (lower.includes('blog') || lower.includes('post')) return 'bx-news';
        return 'bx-bookmark';
    }

    getTypeBadgeInfo(itemType) {
        switch (itemType) {
            case 'command':
                return { label: 'Command', className: 'qa-type-command' };
            case 'snippet':
                return { label: 'Snippet', className: 'qa-type-snippet' };
            case 'link':
                return { label: 'Link', className: 'qa-type-link' };
            default:
                return { label: 'Prompt', className: 'qa-type-prompt' };
        }
    }

    getDynamicCustomPlaceholders() {
        const keys = new Set();
        const pattern = /\{\{([a-zA-Z0-9_ -]+)\}\}/g;
        this.items.forEach(item => {
            const text = String(item.content || '');
            let match;
            while ((match = pattern.exec(text)) !== null) {
                const key = match[1].trim();
                if (key && key !== 'XYZ' && key !== 'TITLE') {
                    keys.add(key);
                }
            }
        });
        return Array.from(keys);
    }

    hasPlaceholders(content) {
        return /(\{\{[a-zA-Z0-9_ -]+\}\}|\bXYZ\b|\bTITLE\b)/.test(String(content || ''));
    }

    hasActiveReplacement(content) {
        const text = String(content || '');
        if (this.vars.XYZ.trim() && /(\bXYZ\b|\{\{XYZ\}\})/.test(text)) return true;
        if (this.vars.TITLE.trim() && /(\bTITLE\b|\{\{TITLE\}\})/.test(text)) return true;
        for (const [key, val] of Object.entries(this.vars.custom || {})) {
            if (String(val || '').trim() && text.includes(`{{${key}}}`)) {
                return true;
            }
        }
        return false;
    }

    resolveContent(rawContent) {
        let text = String(rawContent || '');
        const xyzVal = this.vars.XYZ.trim();
        const titleVal = this.vars.TITLE.trim();

        if (xyzVal) {
            text = text.replace(/\{\{XYZ\}\}|\bXYZ\b/g, () => xyzVal);
        }
        if (titleVal) {
            text = text.replace(/\{\{TITLE\}\}|\bTITLE\b/g, () => titleVal);
        }
        Object.entries(this.vars.custom || {}).forEach(([key, val]) => {
            const trimmedVal = String(val || '').trim();
            if (!trimmedVal) return;
            const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            text = text.replace(new RegExp(`\\{\\{${escapedKey}\\}\\}`, 'g'), () => trimmedVal);
        });
        return text;
    }

    renderHighlightedContent(rawContent) {
        const source = String(rawContent || '');
        const tokenRegex = /(\{\{[a-zA-Z0-9_ -]+\}\}|\bXYZ\b|\bTITLE\b)/g;
        let result = '';
        let lastIndex = 0;
        let match;

        while ((match = tokenRegex.exec(source)) !== null) {
            result += api.escapeHtml(source.slice(lastIndex, match.index));
            const token = match[0];
            const innerKey = token.startsWith('{{') && token.endsWith('}}')
                ? token.slice(2, -2).trim()
                : token;

            let activeVal = '';
            if (innerKey === 'XYZ') activeVal = this.vars.XYZ.trim();
            else if (innerKey === 'TITLE') activeVal = this.vars.TITLE.trim();
            else activeVal = String((this.vars.custom && this.vars.custom[innerKey]) || '').trim();

            if (activeVal) {
                result += `<span class="qa-var-chip qa-var-filled" title="Substituted from ${api.escapeHtml(token)}">${api.escapeHtml(activeVal)}</span>`;
            } else {
                result += `<span class="qa-var-chip qa-var-empty" title="Fill ${api.escapeHtml(innerKey)} above to replace automatically">${api.escapeHtml(token)}</span>`;
            }
            lastIndex = tokenRegex.lastIndex;
        }

        result += api.escapeHtml(source.slice(lastIndex));
        return result;
    }

    getSortedCategories() {
        const categorySet = new Set(this.items.map(item => item.category || 'General'));
        const ordered = [];

        this.categoryOrder.forEach(cat => {
            if (categorySet.has(cat)) {
                ordered.push(cat);
                categorySet.delete(cat);
            }
        });

        const remaining = Array.from(categorySet).sort((a, b) => a.localeCompare(b));
        return [...ordered, ...remaining];
    }

    getFilteredItems() {
        const q = this.searchQuery.trim().toLowerCase();
        let filtered = this.items.filter(item => {
            if (this.selectedCategory === 'Pinned' && !item.is_pinned) {
                return false;
            }
            if (this.selectedCategory !== 'All' && this.selectedCategory !== 'Pinned' && item.category !== this.selectedCategory) {
                return false;
            }
            if (!q) return true;

            const haystack = [
                item.title,
                item.category,
                item.item_type,
                item.content,
                item.url,
                item.description,
                item.tags
            ].join(' ').toLowerCase();

            return haystack.includes(q);
        });

        if (this.sortBy === 'most-used') {
            filtered = [...filtered].sort((a, b) => (b.usage_count || 0) - (a.usage_count || 0) || (a.sort_order || 0) - (b.sort_order || 0));
        } else if (this.sortBy === 'alpha') {
            filtered = [...filtered].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
        }

        return filtered;
    }

    async render() {
        const pageTitle = document.getElementById('page-title');
        if (pageTitle) pageTitle.textContent = 'Command Hub';

        const content = this.getContainer();
        if (!content) return;

        content.innerHTML = `
            <div class="glass-panel" style="padding: 40px; text-align: center; color: var(--text-muted);">
                <i class='bx bx-loader-alt bx-spin' style="font-size: 2rem; color: var(--primary-color);"></i>
                <p style="margin-top: 12px;">Loading Command Hub...</p>
            </div>
        `;

        await this.fetchItems();
        this.renderShell();
        this.bindKeyboardShortcuts();
    }

    async fetchItems() {
        try {
            this.items = await api.getQuickCommands();
            this.backendUnavailable = false;
        } catch (error) {
            this.backendUnavailable = true;
            this.items = [];
            window.app.showToast(error.message, 'error');
        }
    }

    bindKeyboardShortcuts() {
        if (this.keydownBound) return;
        this.keydownBound = true;

        document.addEventListener('keydown', (e) => {
            const navEl = document.getElementById('nav-quick-access');
            if (!navEl || !navEl.classList.contains('active')) return;

            const modalOverlay = document.getElementById('global-modal');
            if (modalOverlay && modalOverlay.classList.contains('active')) return;

            const tag = (document.activeElement?.tagName || '').toLowerCase();
            if (e.key === '/' && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
                const searchInput = document.getElementById('qa-search-input');
                if (searchInput) {
                    e.preventDefault();
                    searchInput.focus();
                    searchInput.select();
                }
            }
        });
    }

    renderShell() {
        const content = this.getContainer();
        if (!content) return;

        if (this.backendUnavailable) {
            content.innerHTML = `
                <div class="glass-panel qa-empty-state">
                    <i class='bx bx-error-circle' style="font-size: 3rem; color: var(--warning-color);"></i>
                    <h2 style="margin: 14px 0 8px 0;">Command Hub API Not Loaded Yet</h2>
                    <p style="color: var(--text-muted); max-width: 540px; margin: 0 auto 20px auto; line-height: 1.5;">
                        Please restart the ProjectManager backend server (<code>node server/index.js</code>) so the new SQLite table and <code>/api/quick-commands</code> routes become active.
                    </p>
                    <button type="button" class="btn btn-primary" onclick="quickAccess.render()">
                        <i class='bx bx-refresh'></i> Retry Connection
                    </button>
                </div>
            `;
            return;
        }

        const customPlaceholders = this.getDynamicCustomPlaceholders();
        const pinnedCount = this.items.filter(i => i.is_pinned).length;

        content.innerHTML = `
            <div class="qa-container">
                <div class="glass-panel qa-toolbar-panel">
                    <div class="qa-header-row">
                        <div>
                            <h2 class="qa-heading">
                                <i class='bx bx-bolt-circle' style="color: var(--primary-color);"></i>
                                Command Hub
                                <span class="qa-count-pill" id="qa-total-stats">${this.items.length} items • ${pinnedCount} pinned</span>
                            </h2>
                            <p class="qa-subtitle">
                                One-click access to your recurring AI prompts, task commands, workflow links, and blog snippets.
                            </p>
                        </div>
                        <div class="qa-header-actions">
                            <button type="button" class="btn btn-primary" onclick="quickAccess.openAddModal()">
                                <i class='bx bx-plus'></i> Add Item
                            </button>
                        </div>
                    </div>

                    <div class="qa-controls-row">
                        <div class="qa-search-wrap">
                            <i class='bx bx-search qa-search-icon'></i>
                            <input
                                type="text"
                                id="qa-search-input"
                                class="form-control qa-search-input"
                                value="${api.escapeHtml(this.searchQuery)}"
                                placeholder="Search prompts, commands, links, or tags... (Press /)"
                                autocomplete="off"
                            >
                            <button
                                type="button"
                                id="qa-search-clear"
                                class="btn-icon qa-search-clear"
                                title="Clear search"
                                style="display: ${this.searchQuery ? 'inline-flex' : 'none'};"
                            >
                                <i class='bx bx-x'></i>
                            </button>
                        </div>

                        <div class="qa-sort-wrap">
                            <label for="qa-sort-select" class="qa-sort-label">Sort:</label>
                            <select id="qa-sort-select" class="form-control qa-sort-select">
                                <option value="default" ${this.sortBy === 'default' ? 'selected' : ''}>Default Order</option>
                                <option value="most-used" ${this.sortBy === 'most-used' ? 'selected' : ''}>Most Used</option>
                                <option value="alpha" ${this.sortBy === 'alpha' ? 'selected' : ''}>A – Z</option>
                            </select>
                        </div>
                    </div>

                    <div class="qa-vars-bar">
                        <div class="qa-vars-title">
                            <i class='bx bx-edit-alt'></i>
                            <span>Quick Fill:</span>
                        </div>
                        <div class="qa-var-field">
                            <label for="qa-var-xyz">Task (XYZ)</label>
                            <input
                                type="text"
                                id="qa-var-xyz"
                                class="form-control qa-var-input"
                                value="${api.escapeHtml(this.vars.XYZ)}"
                                placeholder="e.g., 868k28rhv"
                                autocomplete="off"
                            >
                        </div>
                        <div class="qa-var-field">
                            <label for="qa-var-title">Post Title (TITLE)</label>
                            <input
                                type="text"
                                id="qa-var-title"
                                class="form-control qa-var-input"
                                value="${api.escapeHtml(this.vars.TITLE)}"
                                placeholder="e.g., Mastering Salesforce Flows"
                                autocomplete="off"
                            >
                        </div>
                        ${customPlaceholders.map(key => `
                            <div class="qa-var-field">
                                <label>${api.escapeHtml(key)}</label>
                                <input
                                    type="text"
                                    class="form-control qa-var-input qa-custom-var-input"
                                    data-var-key="${api.escapeHtml(key)}"
                                    value="${api.escapeHtml((this.vars.custom && this.vars.custom[key]) || '')}"
                                    placeholder="Value for {{${api.escapeHtml(key)}}}"
                                    autocomplete="off"
                                >
                            </div>
                        `).join('')}
                        <button
                            type="button"
                            id="qa-vars-clear"
                            class="btn btn-secondary qa-vars-clear-btn"
                            style="display: ${this.hasAnyVarValue() ? 'inline-flex' : 'none'};"
                            title="Clear Quick Fill values"
                        >
                            <i class='bx bx-x'></i> Clear Values
                        </button>
                    </div>

                    <div class="qa-filter-pills" id="qa-filter-pills">
                        ${this.renderCategoryPills()}
                    </div>
                </div>

                <div id="qa-results-area">
                    ${this.renderResultsMarkup()}
                </div>
            </div>
        `;

        this.bindToolbarEvents();
    }

    hasAnyVarValue() {
        if (this.vars.XYZ.trim() || this.vars.TITLE.trim()) return true;
        return Object.values(this.vars.custom || {}).some(v => String(v || '').trim().length > 0);
    }

    bindToolbarEvents() {
        const searchInput = document.getElementById('qa-search-input');
        const clearBtn = document.getElementById('qa-search-clear');
        const sortSelect = document.getElementById('qa-sort-select');
        const xyzInput = document.getElementById('qa-var-xyz');
        const titleInput = document.getElementById('qa-var-title');
        const varsClearBtn = document.getElementById('qa-vars-clear');

        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value;
                if (clearBtn) clearBtn.style.display = this.searchQuery ? 'inline-flex' : 'none';
                this.refreshResultsOnly();
            });
            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.searchQuery) {
                    this.searchQuery = '';
                    searchInput.value = '';
                    if (clearBtn) clearBtn.style.display = 'none';
                    this.refreshResultsOnly();
                }
            });
        }

        if (clearBtn && searchInput) {
            clearBtn.addEventListener('click', () => {
                this.searchQuery = '';
                searchInput.value = '';
                clearBtn.style.display = 'none';
                this.refreshResultsOnly();
                searchInput.focus();
            });
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                this.sortBy = e.target.value;
                this.refreshResultsOnly();
            });
        }

        const handleVarChange = () => {
            this.saveVars();
            if (varsClearBtn) {
                varsClearBtn.style.display = this.hasAnyVarValue() ? 'inline-flex' : 'none';
            }
            this.refreshResultsOnly();
        };

        if (xyzInput) {
            xyzInput.addEventListener('input', (e) => {
                this.vars.XYZ = e.target.value;
                handleVarChange();
            });
        }

        if (titleInput) {
            titleInput.addEventListener('input', (e) => {
                this.vars.TITLE = e.target.value;
                handleVarChange();
            });
        }

        document.querySelectorAll('.qa-custom-var-input').forEach(inputEl => {
            inputEl.addEventListener('input', (e) => {
                const key = e.target.getAttribute('data-var-key');
                if (!this.vars.custom) this.vars.custom = {};
                this.vars.custom[key] = e.target.value;
                handleVarChange();
            });
        });

        if (varsClearBtn) {
            varsClearBtn.addEventListener('click', () => {
                this.vars = { XYZ: '', TITLE: '', custom: {} };
                if (xyzInput) xyzInput.value = '';
                if (titleInput) titleInput.value = '';
                document.querySelectorAll('.qa-custom-var-input').forEach(el => {
                    el.value = '';
                });
                handleVarChange();
            });
        }
    }

    refreshStatsAndPills() {
        const statsEl = document.getElementById('qa-total-stats');
        const pillsEl = document.getElementById('qa-filter-pills');
        const pinnedCount = this.items.filter(i => i.is_pinned).length;
        if (statsEl) {
            statsEl.textContent = `${this.items.length} items • ${pinnedCount} pinned`;
        }
        if (pillsEl) {
            pillsEl.innerHTML = this.renderCategoryPills();
        }
    }

    refreshResultsOnly() {
        const resultsArea = document.getElementById('qa-results-area');
        if (resultsArea) {
            resultsArea.innerHTML = this.renderResultsMarkup();
        }
    }

    selectCategory(category) {
        this.selectedCategory = category;
        this.refreshStatsAndPills();
        this.refreshResultsOnly();
    }

    renderCategoryPills() {
        const categories = this.getSortedCategories();
        const pinnedCount = this.items.filter(i => i.is_pinned).length;
        const countsByCategory = {};
        this.items.forEach(item => {
            const cat = item.category || 'General';
            countsByCategory[cat] = (countsByCategory[cat] || 0) + 1;
        });

        if (this.selectedCategory !== 'All' && this.selectedCategory !== 'Pinned' && !countsByCategory[this.selectedCategory]) {
            this.selectedCategory = 'All';
        }

        let html = `
            <button type="button" class="qa-pill ${this.selectedCategory === 'All' ? 'active' : ''}" onclick="quickAccess.selectCategory('All')">
                All <span>${this.items.length}</span>
            </button>
            <button type="button" class="qa-pill ${this.selectedCategory === 'Pinned' ? 'active' : ''}" onclick="quickAccess.selectCategory('Pinned')">
                <i class='bx bxs-star' style="color: var(--warning-color);"></i> Pinned <span>${pinnedCount}</span>
            </button>
        `;

        categories.forEach(cat => {
            const isActive = this.selectedCategory === cat;
            html += `
                <button type="button" class="qa-pill ${isActive ? 'active' : ''}" onclick="quickAccess.selectCategory(${api.escapeHtml(JSON.stringify(cat))})">
                    <i class='bx ${this.getCategoryIcon(cat)}'></i>
                    ${api.escapeHtml(cat)}
                    <span>${countsByCategory[cat] || 0}</span>
                </button>
            `;
        });

        return html;
    }

    renderResultsMarkup() {
        const filtered = this.getFilteredItems();

        if (this.items.length === 0) {
            return `
                <div class="glass-panel qa-empty-state">
                    <i class='bx bx-bolt-circle' style="font-size: 3rem; color: var(--text-muted); opacity: 0.5;"></i>
                    <h3 style="margin-top: 12px;">No Quick Commands Yet</h3>
                    <p style="color: var(--text-muted); margin: 8px 0 20px 0;">
                        Add your recurring AI prompts, shell commands, or frequently visited links.
                    </p>
                    <button type="button" class="btn btn-primary" onclick="quickAccess.openAddModal()">
                        <i class='bx bx-plus'></i> Add Your First Item
                    </button>
                </div>
            `;
        }

        if (filtered.length === 0) {
            return `
                <div class="glass-panel qa-empty-state">
                    <i class='bx bx-search-alt' style="font-size: 2.5rem; color: var(--text-muted); opacity: 0.6;"></i>
                    <h3 style="margin-top: 12px;">No Matching Items</h3>
                    <p style="color: var(--text-muted); margin-top: 6px;">
                        Try clearing your search or switching category filters.
                    </p>
                </div>
            `;
        }

        let html = '';

        // Top Pinned Quick Launch strip when browsing All without search
        const pinnedItems = this.items.filter(i => i.is_pinned);
        if (this.selectedCategory === 'All' && !this.searchQuery.trim() && pinnedItems.length > 0) {
            html += `
                <div class="glass-panel qa-pinned-bar">
                    <div class="qa-pinned-header">
                        <span class="qa-pinned-title">
                            <i class='bx bxs-star' style="color: var(--warning-color);"></i>
                            Pinned Quick Launch
                        </span>
                        <span class="qa-pinned-hint">1-click copy or open</span>
                    </div>
                    <div class="qa-pinned-chips">
                        ${pinnedItems.map(item => this.renderPinnedChip(item)).join('')}
                    </div>
                </div>
            `;
        }

        // Group filtered items by category
        const grouped = new Map();
        if (this.selectedCategory === 'Pinned' || this.sortBy === 'most-used' || this.sortBy === 'alpha') {
            const label = this.selectedCategory === 'Pinned'
                ? 'Pinned Favorites'
                : (this.selectedCategory === 'All' ? 'All Items' : this.selectedCategory);
            grouped.set(label, filtered);
        } else {
            const orderedCategories = this.getSortedCategories();
            orderedCategories.forEach(cat => {
                const catItems = filtered.filter(i => (i.category || 'General') === cat);
                if (catItems.length > 0) {
                    grouped.set(cat, catItems);
                }
            });
        }

        grouped.forEach((catItems, categoryName) => {
            const showAddToCat = this.selectedCategory !== 'Pinned' && categoryName !== 'All Items' && categoryName !== 'Pinned Favorites';
            html += `
                <section class="qa-category-section">
                    <div class="qa-category-header">
                        <div class="qa-category-title-wrap">
                            <i class='bx ${this.getCategoryIcon(categoryName)}' style="color: var(--primary-color); font-size: 1.2rem;"></i>
                            <h3>${api.escapeHtml(categoryName)}</h3>
                            <span class="qa-category-count">${catItems.length}</span>
                        </div>
                        ${showAddToCat ? `
                            <button type="button" class="btn-icon qa-add-in-cat" onclick="quickAccess.openAddModal(${api.escapeHtml(JSON.stringify(categoryName))})" title="Add item to ${api.escapeHtml(categoryName)}">
                                <i class='bx bx-plus'></i> Add
                            </button>
                        ` : ''}
                    </div>
                    <div class="qa-cards-grid">
                        ${catItems.map(item => this.renderCard(item)).join('')}
                    </div>
                </section>
            `;
        });

        return html;
    }

    renderPinnedChip(item) {
        const safeUrl = this.getSafeUrl(item.url || (item.item_type === 'link' ? item.content : ''));
        if (item.item_type === 'link' && safeUrl) {
            return `
                <div class="qa-pinned-chip">
                    <a href="${api.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="qa-pinned-chip-main" onclick="quickAccess.recordUse(${item.id})" title="Open ${api.escapeHtml(safeUrl)}">
                        <i class='bx bx-link-external' style="color: var(--success-color);"></i>
                        <span>${api.escapeHtml(item.title)}</span>
                    </a>
                    <button type="button" class="btn-icon qa-chip-copy" onclick="quickAccess.copyItem(${item.id}, this)" title="Copy URL">
                        <i class='bx bx-copy'></i>
                    </button>
                </div>
            `;
        }

        return `
            <button type="button" class="qa-pinned-chip qa-pinned-chip-btn" onclick="quickAccess.copyItem(${item.id}, this)" title="Click to copy: ${api.escapeHtml(item.title)}">
                <i class='bx bx-copy' style="color: var(--primary-color);"></i>
                <span>${api.escapeHtml(item.title)}</span>
            </button>
        `;
    }

    renderCard(item) {
        const typeInfo = this.getTypeBadgeInfo(item.item_type);
        const safeUrl = this.getSafeUrl(item.url || (item.item_type === 'link' ? item.content : ''));
        const isMultiline = String(item.content || '').includes('\n') || String(item.content || '').length > 140;
        const hasReplacedVars = this.hasActiveReplacement(item.content);
        const isLink = item.item_type === 'link';

        return `
            <article class="glass-panel qa-card ${isMultiline ? 'qa-card-wide' : ''}" data-item-id="${item.id}">
                <div class="qa-card-top">
                    <div class="qa-card-title-group">
                        <span class="qa-type-badge ${typeInfo.className}">${typeInfo.label}</span>
                        <h4 class="qa-card-title">${api.escapeHtml(item.title)}</h4>
                    </div>
                    <div class="qa-card-icon-actions">
                        <button
                            type="button"
                            class="btn-icon ${item.is_pinned ? 'qa-pin-active' : ''}"
                            onclick="quickAccess.togglePin(${item.id})"
                            title="${item.is_pinned ? 'Unpin from favorites' : 'Pin to favorites'}"
                        >
                            <i class='bx ${item.is_pinned ? 'bxs-star' : 'bx-star'}'></i>
                        </button>
                        <button type="button" class="btn-icon" onclick="quickAccess.openEditModal(${item.id})" title="Edit item">
                            <i class='bx bx-edit'></i>
                        </button>
                        <button type="button" class="btn-icon qa-delete-btn" onclick="quickAccess.confirmDelete(${item.id})" title="Delete item">
                            <i class='bx bx-trash'></i>
                        </button>
                    </div>
                </div>

                ${isLink && safeUrl ? `
                    <div class="qa-link-box">
                        <a href="${api.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="qa-link-url" onclick="quickAccess.recordUse(${item.id})">
                            ${api.escapeHtml(safeUrl)}
                        </a>
                    </div>
                ` : `
                    <pre class="qa-code-box">${this.renderHighlightedContent(item.content)}</pre>
                `}

                ${item.description ? `<p class="qa-card-desc">${api.escapeHtml(item.description)}</p>` : ''}

                <div class="qa-card-footer">
                    <div class="qa-card-meta">
                        ${item.usage_count > 0 ? `<span class="qa-usage-badge" id="qa-usage-${item.id}">Used ${item.usage_count}×</span>` : `<span class="qa-usage-badge" id="qa-usage-${item.id}" style="display:none;"></span>`}
                        ${hasReplacedVars ? `<span class="qa-filled-indicator"><i class='bx bx-check'></i> Variables applied</span>` : ''}
                    </div>

                    <div class="qa-card-actions">
                        ${safeUrl ? `
                            <a href="${api.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn ${isLink ? 'btn-primary' : 'btn-secondary'} qa-action-btn" onclick="quickAccess.recordUse(${item.id})">
                                <i class='bx bx-link-external'></i> ${isLink ? 'Open Link' : 'Open URL'}
                            </a>
                        ` : ''}
                        ${hasReplacedVars ? `
                            <button type="button" class="btn btn-secondary qa-action-btn" onclick="quickAccess.copyItem(${item.id}, this, true)" title="Copy original template without replacements">
                                <i class='bx bx-copy'></i> Raw
                            </button>
                        ` : ''}
                        <button type="button" class="btn ${isLink ? 'btn-secondary' : 'btn-primary'} qa-action-btn" onclick="quickAccess.copyItem(${item.id}, this, false)">
                            <i class='bx bx-copy'></i> ${isLink ? 'Copy URL' : (hasReplacedVars ? 'Copy Filled' : 'Copy')}
                        </button>
                    </div>
                </div>
            </article>
        `;
    }

    async writeToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        textarea.remove();
        if (!ok) {
            throw new Error('Clipboard write failed');
        }
    }

    async copyItem(id, btnEl, useRaw = false) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        const textToCopy = useRaw ? item.content : this.resolveContent(item.content);
        try {
            await this.writeToClipboard(textToCopy);
            window.app.showToast(`Copied "${item.title}"`);

            if (btnEl) {
                const icon = btnEl.querySelector('i');
                const originalHtml = btnEl.innerHTML;
                if (btnEl.classList.contains('qa-chip-copy') && icon) {
                    icon.className = 'bx bx-check';
                    icon.style.color = 'var(--success-color)';
                    setTimeout(() => {
                        icon.className = 'bx bx-copy';
                        icon.style.color = '';
                    }, 1500);
                } else if (btnEl.classList.contains('qa-pinned-chip-btn')) {
                    btnEl.classList.add('qa-copied');
                    if (icon) icon.className = 'bx bx-check';
                    setTimeout(() => {
                        btnEl.classList.remove('qa-copied');
                        if (icon) icon.className = 'bx bx-copy';
                    }, 1500);
                } else {
                    btnEl.innerHTML = `<i class='bx bx-check'></i> Copied!`;
                    btnEl.classList.add('qa-copied-btn');
                    setTimeout(() => {
                        btnEl.innerHTML = originalHtml;
                        btnEl.classList.remove('qa-copied-btn');
                    }, 1500);
                }
            }

            await this.recordUse(id);
        } catch (err) {
            console.error('Copy failed:', err);
            window.app.showToast('Failed to copy to clipboard', 'error');
        }
    }

    async recordUse(id) {
        try {
            const res = await api.trackQuickCommandUse(id);
            const item = this.items.find(i => i.id === id);
            if (item && typeof res.usage_count === 'number') {
                item.usage_count = res.usage_count;
                const badge = document.getElementById(`qa-usage-${id}`);
                if (badge) {
                    badge.textContent = `Used ${res.usage_count}×`;
                    badge.style.display = 'inline-block';
                }
            }
        } catch {
            // Non-blocking telemetry update
        }
    }

    async togglePin(id) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        try {
            const updated = await api.toggleQuickCommandPin(id, !item.is_pinned);
            const idx = this.items.findIndex(i => i.id === id);
            if (idx !== -1) this.items[idx] = updated;
            window.app.showToast(updated.is_pinned ? `Pinned "${updated.title}"` : `Unpinned "${updated.title}"`);
            this.refreshStatsAndPills();
            this.refreshResultsOnly();
        } catch (err) {
            window.app.showToast(err.message, 'error');
        }
    }

    openAddModal(defaultCategory = '') {
        this.showItemModal(null, defaultCategory);
    }

    openEditModal(id) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;
        this.showItemModal(item);
    }

    showItemModal(item = null, defaultCategory = '') {
        const isEdit = !!item;
        const categories = Array.from(new Set([...this.categoryOrder, ...this.getSortedCategories()]));
        const initialCategory = item ? item.category : (defaultCategory || (this.selectedCategory !== 'All' && this.selectedCategory !== 'Pinned' ? this.selectedCategory : 'Task Workflow'));
        const initialType = item ? item.item_type : (initialCategory === 'Quick Links' ? 'link' : 'prompt');

        const html = `
            <h2 style="margin-bottom: 20px;">${isEdit ? 'Edit' : 'Add'} Quick Command</h2>
            <form id="qa-item-form">
                <div class="form-group">
                    <label>Title</label>
                    <input type="text" id="qa-form-title" class="form-control" value="${api.escapeHtml(item?.title || '')}" placeholder="e.g., Review Task Feedback" required>
                </div>

                <div class="qa-form-row">
                    <div class="form-group" style="flex: 1;">
                        <label>Category</label>
                        <input type="text" id="qa-form-category" list="qa-category-suggestions" class="form-control" value="${api.escapeHtml(initialCategory)}" placeholder="e.g., GitHub, Task Workflow" required>
                        <datalist id="qa-category-suggestions">
                            ${categories.map(cat => `<option value="${api.escapeHtml(cat)}"></option>`).join('')}
                        </datalist>
                    </div>
                    <div class="form-group" style="width: 150px;">
                        <label>Type</label>
                        <select id="qa-form-type" class="form-control">
                            <option value="prompt" ${initialType === 'prompt' ? 'selected' : ''}>Prompt</option>
                            <option value="command" ${initialType === 'command' ? 'selected' : ''}>Command</option>
                            <option value="snippet" ${initialType === 'snippet' ? 'selected' : ''}>Snippet</option>
                            <option value="link" ${initialType === 'link' ? 'selected' : ''}>Link</option>
                        </select>
                    </div>
                </div>

                <div class="form-group">
                    <label id="qa-form-content-label">${initialType === 'link' ? 'URL' : 'Prompt / Command / Snippet Content'}</label>
                    <textarea id="qa-form-content" class="form-control qa-form-textarea" rows="5" placeholder="Paste your prompt, command, snippet, or URL... (Tip: use XYZ, TITLE, or {{variable}} for Quick Fill)" required>${api.escapeHtml(item?.content || '')}</textarea>
                </div>

                <div class="form-group" id="qa-form-url-group">
                    <label>Reference URL (Optional)</label>
                    <input type="url" id="qa-form-url" class="form-control" value="${api.escapeHtml(item?.url || '')}" placeholder="https://...">
                </div>

                <div class="form-group">
                    <label>Description / Notes (Optional)</label>
                    <input type="text" id="qa-form-desc" class="form-control" value="${api.escapeHtml(item?.description || '')}" placeholder="Short hint on when to use this">
                </div>

                <div class="form-group">
                    <label>Tags (Optional, comma-separated)</label>
                    <input type="text" id="qa-form-tags" class="form-control" value="${api.escapeHtml(item?.tags || '')}" placeholder="e.g., git, branch, review, blog">
                </div>

                <div class="form-group" style="margin-bottom: 8px;">
                    <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--text-main);">
                        <input type="checkbox" id="qa-form-pinned" ${item?.is_pinned ? 'checked' : ''}>
                        Pin to Quick Launch favorites
                    </label>
                </div>

                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 24px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Item'}</button>
                </div>
            </form>
        `;

        modals.open(html);

        const typeSelect = document.getElementById('qa-form-type');
        const contentLabel = document.getElementById('qa-form-content-label');
        const contentInput = document.getElementById('qa-form-content');
        const urlInput = document.getElementById('qa-form-url');
        const urlGroup = document.getElementById('qa-form-url-group');

        const syncTypeUI = () => {
            const isLink = typeSelect.value === 'link';
            contentLabel.textContent = isLink ? 'Link URL' : 'Prompt / Command / Snippet Content';
            contentInput.rows = isLink ? 2 : 5;
            urlGroup.style.display = isLink ? 'none' : 'block';
        };
        syncTypeUI();
        typeSelect.addEventListener('change', syncTypeUI);

        document.getElementById('qa-item-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const item_type = typeSelect.value;
            const contentVal = contentInput.value.trim();
            const payload = {
                title: document.getElementById('qa-form-title').value.trim(),
                category: document.getElementById('qa-form-category').value.trim() || 'General',
                item_type,
                content: contentVal,
                url: item_type === 'link' ? contentVal : urlInput.value.trim(),
                description: document.getElementById('qa-form-desc').value.trim(),
                tags: document.getElementById('qa-form-tags').value.trim(),
                is_pinned: document.getElementById('qa-form-pinned').checked ? 1 : 0
            };

            try {
                if (isEdit) {
                    const updated = await api.updateQuickCommand(item.id, payload);
                    const idx = this.items.findIndex(i => i.id === item.id);
                    if (idx !== -1) this.items[idx] = updated;
                    window.app.showToast('Quick command updated!');
                } else {
                    const created = await api.createQuickCommand(payload);
                    this.items.push(created);
                    window.app.showToast('Quick command added!');
                }
                modals.close();
                this.renderShell();
            } catch (err) {
                window.app.showToast(err.message, 'error');
            }
        });
    }

    confirmDelete(id) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        modals.showConfirm(`Are you sure you want to delete "${api.escapeHtml(item.title)}"?`, async () => {
            try {
                await api.deleteQuickCommand(id);
                this.items = this.items.filter(i => i.id !== id);
                modals.close();
                window.app.showToast('Quick command deleted');
                this.refreshStatsAndPills();
                this.refreshResultsOnly();
            } catch (err) {
                window.app.showToast(err.message, 'error');
            }
        });
    }
}

const quickAccess = new QuickAccess();
