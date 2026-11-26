class ProjectDetail {
    constructor() {
        this.container = document.getElementById('app-content');
        this.currentProject = null;
        this.showAllTasks = false;
    }

    getBadgeClass(status) {
        if (status === 'Active' || status === 'Done') return 'badge-active';
        if (status === 'On Hold' || status === 'Blocked') return 'badge-hold';
        if (status === 'Completed') return 'badge-completed';
        return '';
    }

    async render(projectId) {
        try {
            this.currentProject = await api.getProject(projectId, this.showAllTasks);
            const p = this.currentProject;

            document.getElementById('page-title').innerHTML = `
                <div style="display: flex; align-items: center; gap: 12px; cursor: pointer" onclick="app.navigateHome()">
                    <i class='bx bx-arrow-back' style="color: var(--text-muted)"></i>
                    ${p.name}
                </div>
            `;

            let html = `
                <div class="glass-panel" style="padding: 32px; margin-bottom: 24px;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div style="flex: 1;">
                            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                                <h2 style="font-size: 2rem;">${p.name}</h2>
                                <span class="badge ${this.getBadgeClass(p.status)}">${p.status}</span>
                            </div>
                            <p style="color: var(--text-muted); font-size: 1.1rem; max-width: 600px;">${p.description || 'No description provided.'}</p>
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <button class="btn btn-icon" onclick="projectDetail.editProject()"><i class='bx bx-edit'></i> Edit</button>
                            <button class="btn btn-icon" style="color: var(--danger-color)" onclick="projectDetail.deleteProject()"><i class='bx bx-trash'></i> Delete</button>
                        </div>
                    </div>
                </div>

                <div class="sections-container" style="display: flex; flex-direction: column; gap: 24px;">
                    <!-- Credentials Section -->
                    <div class="glass-panel" style="padding: 24px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 24px;">
                            <h3>Credentials (${p.credentials?.length || 0})</h3>
                            <button class="btn btn-primary" onclick="projectDetail.addCredential()"><i class='bx bx-plus'></i> Add Credentials</button>
                        </div>
                        ${this.renderCredentials(p.credentials)}
                    </div>

                    <!-- Connections Section -->
                    <div class="glass-panel" style="padding: 24px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 24px;">
                            <h3>SFDC Connections (${p.connections.length})</h3>
                            <div style="display: flex; gap: 8px;">
                                <button class="btn" style="background: rgba(255, 255, 255, 0.08); color: var(--text-main);" onclick="projectDetail.newConnection()"><i class='bx bx-cloud-lightning'></i> New Connection</button>
                                <button class="btn btn-primary" onclick="projectDetail.addConnection()"><i class='bx bx-plus'></i> Add Connection</button>
                            </div>
                        </div>
                        ${this.renderConnections(p.connections)}
                    </div>

                    <!-- Paths Section -->
                    <div class="glass-panel" style="padding: 24px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 24px;">
                            <h3>Local Paths (${p.paths.length})</h3>
                            <button class="btn btn-primary" onclick="projectDetail.addPath()"><i class='bx bx-plus'></i> Map Path</button>
                        </div>
                        ${this.renderPaths(p.paths)}
                    </div>

                    <!-- Tasks Section -->
                    <div class="glass-panel" style="padding: 24px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 24px;">
                            <h3>Tasks (${p.tasks.length})</h3>
                            <div style="display: flex; gap: 8px;">
                                <button class="btn" style="background: var(--surface-light); color: var(--text-color);" onclick="projectDetail.toggleAllTasks()"><i class='bx bx-list-ul'></i> ${this.showAllTasks ? 'Hide Done/Blocked' : 'Show All Tasks'}</button>
                                <button class="btn" style="background: var(--surface-light); color: var(--text-color);" onclick="projectDetail.refreshProjectContext()" title="Refresh Context"><i class='bx bx-refresh'></i> Refresh Context</button>
                                <button class="btn btn-primary" onclick="projectDetail.addTask()"><i class='bx bx-plus'></i> New Task</button>
                            </div>
                        </div>
                        ${this.renderTasks(p.tasks)}
                    </div>
                </div>
            `;

            this.container.innerHTML = html;

        } catch (error) {
            app.showToast(error.message, 'error');
            app.navigateHome();
        }
    }

    renderConnections(conns) {
        if (conns.length === 0) return '<p style="color: var(--text-muted)">No connections mapped yet.</p>';
        return `
            <table class="data-table">
                <thead><tr><th>Alias</th><th>Username</th><th>Type</th><th>Actions</th></tr></thead>
                <tbody>
                    ${conns.map(c => `
                        <tr>
                            <td style="font-weight: 500; color: var(--primary-color)">${c.alias}</td>
                            <td>${c.username || '-'}</td>
                            <td><span class="badge">${c.org_type}</span></td>
                            <td style="display: flex; gap: 8px;">
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.editConnection(${c.id})" title="Edit Connection"><i class='bx bx-edit'></i></button>
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.openConnection(${c.id}, this)" title="Open in Browser"><i class='bx bx-link-external'></i> Open</button>
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.testConnection(${c.id}, this)" title="Test Connection"><i class='bx bx-check-shield'></i> Test</button>
                                <button class="btn-icon" style="color: var(--danger-color)" onclick="projectDetail.removeConnection(${c.id})"><i class='bx bx-trash'></i></button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    renderPaths(paths) {
        if (paths.length === 0) return '<p style="color: var(--text-muted)">No local paths mapped yet.</p>';
        return `
            <table class="data-table">
                <thead><tr><th>Label</th><th>Path</th><th>Actions</th></tr></thead>
                <tbody>
                    ${paths.map(p => `
                        <tr>
                            <td style="font-weight: 500;">${p.label || '-'}</td>
                            <td style="font-family: monospace; color: var(--text-muted)">${p.path}</td>
                            <td style="display: flex; gap: 8px;">
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.editPath(${p.id})" title="Edit Path"><i class='bx bx-edit'></i></button>
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.openPathInIDE(${p.id}, 'intellij', this)" title="Open in IntelliJ IDE"><i class='bx bx-code-alt'></i> IntelliJ</button>
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.openPathInIDE(${p.id}, 'antigravity', this)" title="Open in Antigravity"><i class='bx bx-code-alt'></i> Antigravity</button>
                                <button class="btn-icon" style="color: var(--danger-color)" onclick="projectDetail.removePath(${p.id})"><i class='bx bx-trash'></i></button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    renderTasks(tasks) {
        if (tasks.length === 0) return '<p style="color: var(--text-muted)">No active tasks found.</p>';
        return `
            <table class="data-table">
                <thead><tr><th>Title</th><th>Status</th><th>Priority</th><th>Actions</th></tr></thead>
                <tbody>
                    ${tasks.map(t => `
                        <tr>
                            <td style="font-weight: 500; cursor: pointer; color: var(--primary-color);" onclick="projectDetail.toggleTaskContent(${t.id})" title="Click to view task content">
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <i class='bx bx-chevron-right' id="task-icon-${t.id}"></i>
                                    ${t.title}
                                </div>
                            </td>
                            <td><span class="badge ${this.getBadgeClass(t.status)}">${t.status}</span></td>
                            <td>${t.priority}</td>
                            <td style="display: flex; gap: 8px;">
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.editTask(${t.id})" title="Edit Task"><i class='bx bx-edit'></i></button>
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.openTaskContext(${t.id}, 'intellij', this)" title="Open Context in IntelliJ IDE"><i class='bx bx-code-alt'></i> IntelliJ</button>
                                <button class="btn btn-icon" style="color: var(--primary-color)" onclick="projectDetail.openTaskContext(${t.id}, 'antigravity', this)" title="Open Context in Antigravity"><i class='bx bx-code-alt'></i> Antigravity</button>
                                <button class="btn-icon" style="color: var(--danger-color)" onclick="projectDetail.removeTask(${t.id})" title="Delete Task"><i class='bx bx-trash'></i></button>
                            </td>
                        </tr>
                        <tr id="task-content-${t.id}" style="display: none; background: rgba(255, 255, 255, 0.01);">
                            <td colspan="4" style="padding: 16px 24px; border-bottom: 1px solid var(--border-color);">
                                <div id="task-content-inner-${t.id}" class="markdown-body" style="color: #dcdcdc; font-size: 0.95rem; max-height: 400px; overflow-y: auto; padding: 20px; background: #121218; border: 1px solid rgba(255,255,255,0.05); border-radius: 8px;">Loading...</div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    // Actions
    editProject() {
        modals.showProjectForm(this.currentProject, async (data) => {
            try {
                await api.updateProject(this.currentProject.id, data);
                modals.close();
                app.showToast('Project updated successfully');
                this.render(this.currentProject.id); // Reload
            } catch (err) {
                app.showToast(err.message, 'error');
            }
        });
    }

    deleteProject() {
        modals.showConfirm(`Are you sure you want to delete '${this.currentProject.name}'? This will remove all mapped connections, paths, and tasks.`, async () => {
            try {
                await api.deleteProject(this.currentProject.id);
                modals.close();
                app.showToast('Project deleted');
                app.navigateHome();
            } catch (err) {
                app.showToast(err.message, 'error');
            }
        });
    }

    // Sub-item Adders
    addConnection() {
        modals.showConnectionForm(null, async (data) => {
            try {
                await api.addConnection(this.currentProject.id, data);
                modals.close();
                app.showToast('Connection added');
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    newConnection() {
        const availableCredentials = this.currentProject?.credentials || [];
        modals.showNewConnectionForm(
            { availableCredentials },
            async (webData) => {
                try {
                    const result = await api.authenticateConnection(this.currentProject.id, webData);
                    modals.close();
                    app.showToast(`Successfully authenticated and added connection for ${result.username || webData.alias}`);
                    this.render(this.currentProject.id);
                } catch (err) {
                    app.showToast(err.message, 'error');
                    this.newConnection();
                }
            },
            async (soapData) => {
                try {
                    soapData.projectId = this.currentProject.id;
                    const result = await api.soapLoginConnection(soapData);
                    modals.close();
                    app.showToast(`Successfully authenticated ${result.alias} (${result.username}) via SOAP API`);
                    this.render(this.currentProject.id);
                } catch (err) {
                    app.showToast(err.message, 'error');
                    this.newConnection();
                }
            }
        );
    }

    editConnection(id) {
        const conn = this.currentProject.connections.find(c => c.id === id);
        if (!conn) return;
        modals.showConnectionForm(conn, async (data) => {
            try {
                await api.updateConnection(conn.id, data);
                modals.close();
                app.showToast('Connection updated');
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    addPath() {
        modals.showPathForm(null, async (data) => {
            try {
                await api.addPath(this.currentProject.id, data);
                modals.close();
                app.showToast('Path mapped');
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    editPath(id) {
        const path = this.currentProject.paths.find(p => p.id === id);
        if (!path) return;
        modals.showPathForm(path, async (data) => {
            try {
                await api.updatePath(path.id, data);
                modals.close();
                app.showToast('Path updated');
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    addTask() {
        modals.showTaskForm(null, async (data) => {
            try {
                await api.addTask(this.currentProject.id, data);
                modals.close();
                app.showToast('Task added');
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    editTask(id) {
        const task = this.currentProject.tasks.find(t => t.id === id);
        if (!task) return;

        modals.showTaskForm(task, async (data) => {
            try {
                data.description = task.description; // Preserve description
                await api.updateTask(task.id, data);
                modals.close();
                app.showToast('Task updated');
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    toggleAllTasks() {
        this.showAllTasks = !this.showAllTasks;
        if (this.currentProject) {
            this.render(this.currentProject.id);
        }
    }

    async toggleTaskContent(id) {
        const contentRow = document.getElementById(`task-content-${id}`);
        const icon = document.getElementById(`task-icon-${id}`);

        if (contentRow.style.display === 'none') {
            contentRow.style.display = 'table-row';
            icon.classList.replace('bx-chevron-right', 'bx-chevron-down');

            try {
                const response = await api.getTaskContent(id);
                if (typeof marked !== 'undefined') {
                    document.getElementById(`task-content-inner-${id}`).innerHTML = marked.parse(response.content);
                } else {
                    document.getElementById(`task-content-inner-${id}`).innerText = response.content;
                }
            } catch (err) {
                document.getElementById(`task-content-inner-${id}`).innerText = 'Failed to load task content.';
                app.showToast(err.message, 'error');
            }
        } else {
            contentRow.style.display = 'none';
            icon.classList.replace('bx-chevron-down', 'bx-chevron-right');
        }
    }

    removeTask(id) {
        modals.showConfirm('Remove this task?', async () => {
            try {
                await api.removeTask(id);
                modals.close();
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    // Sub-item Removers
    removeConnection(id) {
        modals.showConfirm('Remove this Salesforce connection?', async () => {
            try {
                await api.removeConnection(id);
                modals.close();
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    async openConnection(id, btn) {
        const originalHtml = btn ? btn.innerHTML : null;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Opening...`;
        }
        try {
            const res = await api.openConnection(id);
            if (res && res.url && res.launched === false) {
                window.open(res.url, '_blank');
            }
            app.showToast('Opening SFDC connection in browser...', 'success');
        } catch (err) {
            app.showToast(err.message, 'error');
        } finally {
            if (btn && originalHtml) {
                btn.disabled = false;
                btn.innerHTML = originalHtml;
            }
        }
    }

    async testConnection(id, btn) {
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Testing...`;
        
        try {
            const result = await api.testConnection(id);
            if (result.success) {
                app.showToast('Success!, Connection configuration is valid.', 'success');
            } else {
                app.showToast('Failed!, Connection configuration is not valid.', 'error');
            }
        } catch (err) {
            app.showToast('Failed!, Connection configuration is not valid.', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
    }

    removePath(id) {
        modals.showConfirm('Remove this local path mapping?', async () => {
            try {
                await api.removePath(id);
                modals.close();
                this.render(this.currentProject.id);
            } catch (err) { app.showToast(err.message, 'error'); }
        });
    }

    async openWithButton(btn, action, successMessage) {
        const originalHtml = btn ? btn.innerHTML : null;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Opening...`;
        }
        try {
            await action();
            app.showToast(successMessage, 'success');
        } catch (err) {
            app.showToast(err.message, 'error');
        } finally {
            if (btn && originalHtml) {
                btn.disabled = false;
                btn.innerHTML = originalHtml;
            }
        }
    }

    openPathInIDE(id, ide, btn) {
        const label = ide === 'intellij' ? 'IntelliJ IDE' : 'Antigravity';
        return this.openWithButton(btn, () => api.openPath(id, ide), `Opening in ${label}...`);
    }

    openTaskContext(id, ide, btn) {
        const label = ide === 'intellij' ? 'IntelliJ IDE' : 'Antigravity';
        return this.openWithButton(btn, () => api.openTaskContext(id, ide), `Opening Context in ${label}...`);
    }

    async refreshProjectContext() {
        try {
            await api.refreshProjectContext(this.currentProject.id);
            app.showToast('Project context refreshed successfully', 'success');
        } catch (err) {
            app.showToast(err.message, 'error');
        }
    }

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
    }

    async copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            app.showToast('Copied to clipboard!', 'success');
        } catch (err) {
            app.showToast('Failed to copy to clipboard', 'error');
        }
    }

    renderCredentials(creds) {
        if (!creds || creds.length === 0) {
            return `<div style="text-align: center; color: var(--text-muted); padding: 24px 0;">No credentials mapped yet.</div>`;
        }

        return `
            <div class="table-responsive">
                <table class="data-table" style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr>
                            <th>Label</th>
                            <th>Login URL</th>
                            <th>Username</th>
                            <th>Password</th>
                            <th>Security Token</th>
                            <th style="min-width: 170px; text-align: right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${creds.map(c => `
                            <tr>
                                <td><strong>${c.label}</strong></td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        ${c.login_url ? `<a href="${c.login_url}" target="_blank" rel="noopener noreferrer" style="color: var(--primary-color); word-break: break-all;">${c.login_url}</a> <button class="btn-icon" onclick="projectDetail.copyText('${c.login_url.replace(/'/g, "\\'")}')" style="padding: 2px;" title="Copy Login URL"><i class='bx bx-copy'></i></button>` : '<span style="color: var(--text-muted);">-</span>'}
                                    </div>
                                </td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <span style="font-family: monospace;">${c.username || '-'}</span>
                                        ${c.username ? `<button class="btn-icon" onclick="projectDetail.copyText('${c.username}')" style="padding: 2px;" title="Copy Username"><i class='bx bx-copy'></i></button>` : ''}
                                    </div>
                                </td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <input type="password" readonly value="${c.password || ''}" class="cred-input" id="cred-pwd-${c.id}" style="width: 120px;">
                                        ${c.password ? `
                                            <button class="btn-icon" onclick="projectDetail.toggleCredential('cred-pwd-${c.id}')" style="padding: 2px;" title="Show/Hide Password"><i class='bx bx-show' id="cred-pwd-${c.id}-icon"></i></button>
                                            <button class="btn-icon" onclick="projectDetail.copyText('${c.password}')" style="padding: 2px;" title="Copy Password"><i class='bx bx-copy'></i></button>
                                        ` : '<span style="color: var(--text-muted);">-</span>'}
                                    </div>
                                </td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <input type="password" readonly value="${c.security_token || ''}" class="cred-input" id="cred-tok-${c.id}" style="width: 150px;">
                                        ${c.security_token ? `
                                            <button class="btn-icon" onclick="projectDetail.toggleCredential('cred-tok-${c.id}')" style="padding: 2px;" title="Show/Hide Security Token"><i class='bx bx-show' id="cred-tok-${c.id}-icon"></i></button>
                                            <button class="btn-icon" onclick="projectDetail.copyText('${c.security_token}')" style="padding: 2px;" title="Copy Security Token"><i class='bx bx-copy'></i></button>
                                        ` : '<span style="color: var(--text-muted);">-</span>'}
                                    </div>
                                </td>
                                <td style="text-align: right; white-space: nowrap;">
                                    <div style="display: flex; gap: 6px; justify-content: flex-end; align-items: center;">
                                        ${api.isSalesforceCredential(c) ? `<button class="btn-cli-login" onclick="projectDetail.soapLoginFromCredential(${c.id})" title="Login to CLI via SOAP"><i class='bx bx-cloud-upload'></i> Login to CLI</button>` : ''}
                                        <button class="btn-icon" onclick="projectDetail.editCredential(${c.id}, \`${c.label.replace(/'/g, "\\'")}\`, \`${(c.login_url || '').replace(/'/g, "\\'")}\`, \`${(c.username || '').replace(/'/g, "\\'")}\`, \`${(c.password || '').replace(/'/g, "\\'")}\`, \`${(c.security_token || '').replace(/'/g, "\\'")}\`)" title="Edit"><i class='bx bx-edit'></i></button>
                                        <button class="btn-icon" style="color: var(--danger-color);" onclick="projectDetail.deleteCredential(${c.id})" title="Delete"><i class='bx bx-trash'></i></button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    soapLoginFromCredential(credId) {
        const cred = this.currentProject.credentials.find(c => c.id === credId);
        if (!cred) return;

        modals.showSoapLoginForm({ credential: cred, projectId: this.currentProject.id }, async (data) => {
            try {
                const result = await api.soapLoginConnection(data);
                modals.close();
                app.showToast(`Successfully authenticated ${result.alias} (${result.username}) via SOAP API`);
                this.render(this.currentProject.id);
            } catch (err) {
                app.showToast(err.message, 'error');
            }
        });
    }

    async addCredential() {
        modals.showCredentialForm(null, async (data) => {
            try {
                await api.addCredential(this.currentProject.id, data);
                app.showToast('Credentials added successfully', 'success');
                modals.close();
                this.load(this.currentProject.id);
            } catch (err) {
                app.showToast(err.message, 'error');
            }
        });
    }

    editCredential(id, label, login_url, username, password, security_token) {
        const credential = { id, label, login_url, username, password, security_token };
        modals.showCredentialForm(credential, async (data) => {
            try {
                await api.updateCredential(id, data);
                app.showToast('Credentials updated successfully', 'success');
                modals.close();
                this.load(this.currentProject.id);
            } catch (err) {
                app.showToast(err.message, 'error');
            }
        });
    }

    async deleteCredential(id) {
        if (!confirm('Are you sure you want to delete these credentials?')) return;
        try {
            await api.removeCredential(id);
            app.showToast('Credentials deleted successfully', 'success');
            this.load(this.currentProject.id);
        } catch (err) {
            app.showToast(err.message, 'error');
        }
    }
}

const projectDetail = new ProjectDetail();
