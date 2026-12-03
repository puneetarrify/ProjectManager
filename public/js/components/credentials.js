const credentialsView = {
    credentials: [],
    sortDirection: 'asc',

    async render() {
        document.getElementById('page-title').textContent = 'Global Credentials';
        const content = document.getElementById('app-content');
        
        try {
            this.credentials = await api.getGlobalCredentials();
            this.sortCredentials();
            this.renderList(content);
        } catch (error) {
            window.app.showToast(error.message, 'error');
        }
    },

    sortCredentials() {
        this.credentials.sort((a, b) => {
            const labelA = (a.label || '').toLowerCase();
            const labelB = (b.label || '').toLowerCase();
            if (labelA < labelB) return this.sortDirection === 'asc' ? -1 : 1;
            if (labelA > labelB) return this.sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    },

    toggleSort() {
        this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        this.sortCredentials();
        const content = document.getElementById('app-content');
        if (content) {
            this.renderList(content);
        }
    },

    renderList(container) {
        let html = `
            <div class="glass-panel" style="padding: 24px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                    <div>
                        <p style="color: var(--text-muted); margin: 0;">Store and manage global credentials not tied to a single project.</p>
                    </div>
                    <button class="btn btn-primary" onclick="credentialsView.addCredential()"><i class='bx bx-plus'></i> Add Credentials</button>
                </div>
        `;

        if (this.credentials.length === 0) {
            html += `
                <div style="text-align: center; color: var(--text-muted); padding: 48px 0;">
                    <i class='bx bx-key' style="font-size: 3rem; margin-bottom: 16px; color: var(--text-muted); opacity: 0.5;"></i>
                    <p>No global credentials found. Click 'Add Credentials' to create your first one.</p>
                </div>
            </div>`;
            container.innerHTML = html;
            return;
        }

        html += `
            <div class="table-responsive">
                <table class="data-table" style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr>
                            <th onclick="credentialsView.toggleSort()" style="cursor: pointer; user-select: none;" title="Click to sort by Label">
                                Label <i class='bx ${this.sortDirection === 'asc' ? 'bx-sort-a-z' : 'bx-sort-z-a'}' style="vertical-align: middle; margin-left: 4px;"></i>
                            </th>
                            <th>Login URL</th>
                            <th>Username</th>
                            <th>Password</th>
                            <th>Additional details</th>
                            <th style="min-width: 170px; text-align: right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.credentials.map(c => `
                            <tr>
                                <td><strong>${api.escapeHtml(c.label)}</strong></td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        ${c.login_url ? `<a href="${api.escapeHtml(c.login_url)}" target="_blank" rel="noopener noreferrer" style="color: var(--primary-color); word-break: break-all;">${api.escapeHtml(c.login_url)}</a> <button class="btn-icon" onclick="credentialsView.copyCredentialField(${c.id}, 'login_url')" style="padding: 2px;" title="Copy Login URL"><i class='bx bx-copy'></i></button>` : '<span style="color: var(--text-muted);">-</span>'}
                                    </div>
                                </td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <span style="font-family: monospace;">${api.escapeHtml(c.username || '-')}</span>
                                        ${c.username ? `<button class="btn-icon" onclick="credentialsView.copyCredentialField(${c.id}, 'username')" style="padding: 2px;" title="Copy Username"><i class='bx bx-copy'></i></button>` : ''}
                                    </div>
                                </td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <input type="password" readonly value="${api.escapeHtml(c.password || '')}" class="cred-input" id="gcred-pwd-${c.id}" style="width: 120px;">
                                        ${c.password ? `
                                            <button class="btn-icon" onclick="credentialsView.toggleCredential('gcred-pwd-${c.id}')" style="padding: 2px;" title="Show/Hide Password"><i class='bx bx-show' id="gcred-pwd-${c.id}-icon"></i></button>
                                            <button class="btn-icon" onclick="credentialsView.copyCredentialField(${c.id}, 'password')" style="padding: 2px;" title="Copy Password"><i class='bx bx-copy'></i></button>
                                        ` : '<span style="color: var(--text-muted);">-</span>'}
                                    </div>
                                </td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px; max-width: 240px;">
                                        ${c.additional_details ? `
                                            <span style="white-space: pre-wrap; word-break: break-word; font-size: 0.9rem;">${api.escapeHtml(c.additional_details)}</span>
                                            <button class="btn-icon" onclick="credentialsView.copyCredentialField(${c.id}, 'additional_details')" style="padding: 2px;" title="Copy Additional details"><i class='bx bx-copy'></i></button>
                                        ` : '<span style="color: var(--text-muted);">-</span>'}
                                    </div>
                                </td>
                                <td style="text-align: right; white-space: nowrap;">
                                    <div style="display: flex; gap: 6px; justify-content: flex-end; align-items: center;">
                                        ${api.isSalesforceCredential(c) ? `<button class="btn-cli-login" onclick="credentialsView.webLoginFromCredential(${c.id})" title="Login to CLI via Browser"><i class='bx bx-window-open'></i> Login to CLI</button>` : ''}
                                        <button class="btn-icon" onclick="credentialsView.editCredential(${c.id})" title="Edit"><i class='bx bx-edit'></i></button>
                                        <button class="btn-icon" style="color: var(--danger-color);" onclick="credentialsView.deleteCredential(${c.id})" title="Delete"><i class='bx bx-trash'></i></button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>`;

        container.innerHTML = html;
    },

    toggleCredential(id) {
        const input = document.getElementById(id);
        const icon = document.getElementById(`${id}-icon`);
        if (input && icon) {
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.replace('bx-show', 'bx-hide');
            } else {
                input.type = 'password';
                icon.classList.replace('bx-hide', 'bx-show');
            }
        }
    },

    async copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            window.app.showToast('Copied to clipboard!', 'success');
        } catch (err) {
            window.app.showToast('Failed to copy to clipboard', 'error');
        }
    },

    async copyCredentialField(credId, field) {
        const cred = this.credentials.find(c => c.id === credId);
        if (!cred || !cred[field]) return;
        await this.copyText(cred[field]);
    },

    addCredential() {
        modals.showCredentialForm(null, true, async (data) => {
            try {
                await api.addGlobalCredential(data);
                window.app.showToast('Global credentials saved successfully');
                modals.close();
                this.render();
            } catch (err) {
                window.app.showToast(err.message, 'error');
            }
        });
    },

    editCredential(id) {
        const credential = this.credentials.find(c => c.id === id);
        if (!credential) return;
        modals.showCredentialForm(credential, true, async (data) => {
            try {
                await api.updateGlobalCredential(id, data);
                window.app.showToast('Global credentials updated successfully');
                modals.close();
                this.render();
            } catch (err) {
                window.app.showToast(err.message, 'error');
            }
        });
    },

    async webLoginFromCredential(credId) {
        const cred = this.credentials.find(c => c.id === credId);
        if (!cred) return;

        const projects = await api.getProjects().catch(() => []);
        modals.showCliLoginForm({ credential: cred, availableCredentials: this.credentials, projects }, async (data) => {
            try {
                const result = await api.webLoginConnection(data);
                modals.close();
                window.app.showToast(`Successfully authenticated ${result.alias}${result.username ? ` (${result.username})` : ''} via Browser UI`);
                this.render();
            } catch (err) {
                modals.close();
                window.app.showToast(err.message, 'error');
            }
        });
    },

    async deleteCredential(id) {
        if (!confirm('Are you sure you want to delete these credentials?')) return;
        try {
            await api.removeGlobalCredential(id);
            window.app.showToast('Global credentials deleted successfully');
            this.render();
        } catch (err) {
            window.app.showToast(err.message, 'error');
        }
    }
};
