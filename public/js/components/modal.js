class ModalManager {
    constructor() {
        this.overlay = document.getElementById('global-modal');
        this.container = document.getElementById('modal-container');
        
        // Close modal when clicking outside
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.close();
        });
    }

    open(contentHTML) {
        this.container.innerHTML = contentHTML;
        this.overlay.classList.add('active');
        
        // Bind cancel buttons automatically
        const cancelBtn = this.container.querySelector('.btn-cancel');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => this.close());
        }
    }

    close() {
        this.overlay.classList.remove('active');
        setTimeout(() => {
            this.container.innerHTML = '';
        }, 300); // Wait for transition
    }

    showProjectForm(project = null, onSubmit) {
        const isEdit = !!project;
        const html = `
            <h2 style="margin-bottom: 24px;">${isEdit ? 'Edit' : 'New'} Project</h2>
            <form id="project-form">
                <div class="form-group">
                    <label>Project Name</label>
                    <input type="text" id="proj-name" class="form-control" value="${project?.name || ''}" required>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="proj-desc" class="form-control" rows="3">${project?.description || ''}</textarea>
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="proj-status" class="form-control">
                        <option value="Active" ${project?.status === 'Active' ? 'selected' : ''}>Active</option>
                        <option value="On Hold" ${project?.status === 'On Hold' ? 'selected' : ''}>On Hold</option>
                        <option value="Completed" ${project?.status === 'Completed' ? 'selected' : ''}>Completed</option>
                        <option value="Archived" ${project?.status === 'Archived' ? 'selected' : ''}>Archived</option>
                    </select>
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 32px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Project'}</button>
                </div>
            </form>
        `;

        this.open(html);
        document.getElementById('project-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                name: document.getElementById('proj-name').value,
                description: document.getElementById('proj-desc').value,
                status: document.getElementById('proj-status').value
            };
            onSubmit(data);
        });
    }

    showConfirm(message, onConfirm) {
        const html = `
            <h2 style="margin-bottom: 16px;">Confirm Action</h2>
            <p style="color: var(--text-muted); margin-bottom: 32px;">${message}</p>
            <div style="display: flex; gap: 12px; justify-content: flex-end;">
                <button type="button" class="btn btn-cancel">Cancel</button>
                <button type="button" class="btn btn-danger" id="confirm-btn">Confirm Delete</button>
            </div>
        `;
        this.open(html);
        document.getElementById('confirm-btn').addEventListener('click', onConfirm);
    }

    showConnectionForm(connection = null, onSubmit) {
        const isEdit = !!connection;
        const html = `
            <h2 style="margin-bottom: 24px;">${isEdit ? 'Edit' : 'Add'} Salesforce Connection</h2>
            <form id="conn-form">
                <div class="form-group">
                    <label>Alias</label>
                    <input type="text" id="conn-alias" class="form-control" value="${connection?.alias || ''}" placeholder="e.g., swfs-partial" required>
                </div>
                <div class="form-group">
                    <label>Username</label>
                    <input type="text" id="conn-user" class="form-control" value="${connection?.username || ''}" placeholder="e.g., user@domain.com.partial">
                </div>
                <div class="form-group">
                    <label>Org Type</label>
                    <select id="conn-type" class="form-control">
                        <option value="Sandbox" ${connection?.org_type === 'Sandbox' ? 'selected' : ''}>Sandbox</option>
                        <option value="Production" ${connection?.org_type === 'Production' ? 'selected' : ''}>Production</option>
                        <option value="DevHub" ${connection?.org_type === 'DevHub' ? 'selected' : ''}>DevHub</option>
                        <option value="Scratch" ${connection?.org_type === 'Scratch' ? 'selected' : ''}>Scratch</option>
                    </select>
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 32px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Connection'}</button>
                </div>
            </form>
        `;
        this.open(html);
        document.getElementById('conn-form').addEventListener('submit', (e) => {
            e.preventDefault();
            onSubmit({
                alias: document.getElementById('conn-alias').value,
                username: document.getElementById('conn-user').value,
                org_type: document.getElementById('conn-type').value
            });
        });
    }

    inferOrgTypeFromUrl(loginUrl = '') {
        const lower = (loginUrl || '').toLowerCase();
        return (lower.includes('test.salesforce.com') || lower.includes('.sandbox.')) ? 'Sandbox' : 'Production';
    }

    defaultLoginUrlForOrgType(orgType = 'Production') {
        return orgType === 'Sandbox' ? 'https://test.salesforce.com/' : 'https://login.salesforce.com/';
    }

    bindOrgTypeLoginUrlSync(orgTypeSelectId, loginUrlInputId) {
        const typeEl = document.getElementById(orgTypeSelectId);
        const urlEl = document.getElementById(loginUrlInputId);
        if (!typeEl || !urlEl) return;

        typeEl.addEventListener('change', () => {
            const currentUrl = (urlEl.value || '').trim().replace(/\/+$/, '').toLowerCase();
            if (!currentUrl || currentUrl === 'https://login.salesforce.com' || currentUrl === 'https://test.salesforce.com') {
                urlEl.value = this.defaultLoginUrlForOrgType(typeEl.value);
            }
        });
    }

    showCliLoginForm({ credential = null, projectId = null, defaultAlias = '', availableCredentials = [], projects = [] } = {}, onSubmit) {
        const cred = credential || {};
        const sfCredentials = availableCredentials.filter(c => api.isSalesforceCredential(c));
        const initialOrgType = this.inferOrgTypeFromUrl(cred.login_url || '');
        const initialUrl = (cred.login_url || '').trim() || this.defaultLoginUrlForOrgType(initialOrgType);
        const initialAlias = (defaultAlias || cred.label || '').trim();

        const html = `
            <h2 style="margin-bottom: 16px;">Login to Salesforce CLI</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 20px; line-height: 1.5;">
                Authenticate to Salesforce CLI via <strong>Browser UI</strong> (<code>sf org login web</code>). A browser window will open so you can log in manually using your passkey.
            </p>
            <form id="cli-login-form">
                ${sfCredentials.length > 0 ? `
                <div class="form-group">
                    <label>Autofill from Saved Credentials</label>
                    <select id="cli-cred-select" class="form-control">
                        <option value="">-- Select Saved Credential --</option>
                        ${sfCredentials.map(c => `<option value="${c.id}" ${c.id === cred.id ? 'selected' : ''}>${api.escapeHtml(c.label)} (${api.escapeHtml(c.username || 'No Username')})</option>`).join('')}
                    </select>
                </div>
                ` : ''}
                ${!projectId && projects.length > 0 ? `
                <div class="form-group">
                    <label>Link Connection to Project (Optional)</label>
                    <select id="cli-project-select" class="form-control">
                        <option value="">None (CLI Only)</option>
                        ${projects.map(p => `<option value="${p.id}">${api.escapeHtml(p.name)}</option>`).join('')}
                    </select>
                </div>
                ` : ''}
                <div class="form-group">
                    <label>Org Alias</label>
                    <input type="text" id="cli-alias" class="form-control" value="${api.escapeHtml(initialAlias)}" placeholder="e.g., TIB_PROD" required>
                </div>
                <div class="form-group">
                    <label>Login / Instance URL</label>
                    <input type="text" id="cli-login-url" class="form-control" value="${api.escapeHtml(initialUrl)}" placeholder="e.g., https://login.salesforce.com/ or My Domain URL">
                </div>
                <div class="form-group">
                    <label>Org Type</label>
                    <select id="cli-org-type" class="form-control">
                        <option value="Production" ${initialOrgType === 'Production' ? 'selected' : ''}>Production</option>
                        <option value="Sandbox" ${initialOrgType === 'Sandbox' ? 'selected' : ''}>Sandbox</option>
                        <option value="DevHub">DevHub</option>
                    </select>
                </div>
                <div class="form-group" style="margin-top: 12px;">
                    <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: normal;">
                        <input type="checkbox" id="cli-set-default" checked> Set as Default Org in Salesforce CLI
                    </label>
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 28px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">
                        <i class='bx bx-navigation'></i> Launch Browser Login
                    </button>
                </div>
            </form>
        `;
        this.open(html);
        this.bindOrgTypeLoginUrlSync('cli-org-type', 'cli-login-url');

        const selectEl = document.getElementById('cli-cred-select');
        if (selectEl) {
            selectEl.addEventListener('change', (e) => {
                const selectedId = parseInt(e.target.value, 10);
                const found = sfCredentials.find(c => c.id === selectedId);
                if (found) {
                    const orgType = this.inferOrgTypeFromUrl(found.login_url || '');
                    document.getElementById('cli-alias').value = found.label || '';
                    document.getElementById('cli-org-type').value = orgType;
                    document.getElementById('cli-login-url').value = (found.login_url || '').trim() || this.defaultLoginUrlForOrgType(orgType);
                }
            });
        }

        document.getElementById('cli-login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const alias = (document.getElementById('cli-alias').value || '').trim();
            const login_url = (document.getElementById('cli-login-url').value || '').trim();
            const org_type = (document.getElementById('cli-org-type').value || '').trim();
            const set_default = document.getElementById('cli-set-default').checked;
            const projectSelectEl = document.getElementById('cli-project-select');
            const selectedProjectId = projectId || (projectSelectEl && projectSelectEl.value ? parseInt(projectSelectEl.value, 10) : null);

            this.showAuthLoading(alias, 'Browser CLI Login');
            onSubmit({
                projectId: selectedProjectId,
                credentialId: cred.id || null,
                alias,
                username: cred.username || '',
                login_url,
                org_type,
                set_default
            });
        });
    }

    showNewConnectionForm({ availableCredentials = [] } = {}, onSubmit) {
        if (typeof availableCredentials === 'function') {
            onSubmit = availableCredentials;
            availableCredentials = [];
        }

        const sfCredentials = availableCredentials.filter(c => api.isSalesforceCredential(c));

        const html = `
            <h2 style="margin-bottom: 16px;">New Salesforce Connection</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 20px; line-height: 1.5;">
                Authenticate a new Salesforce org using <code>sf org login web</code>. A browser window will open automatically so you can sign in using your passkey.
            </p>
            <form id="new-conn-form">
                ${sfCredentials.length > 0 ? `
                <div class="form-group">
                    <label>Autofill from Saved Credentials (Optional)</label>
                    <select id="new-conn-cred-select" class="form-control">
                        <option value="">-- Select Saved Credential --</option>
                        ${sfCredentials.map(c => `<option value="${c.id}">${api.escapeHtml(c.label)} (${api.escapeHtml(c.username || 'No Username')})</option>`).join('')}
                    </select>
                </div>
                ` : ''}
                <div class="form-group">
                    <label>Alias</label>
                    <input type="text" id="new-conn-alias" class="form-control" placeholder="e.g., my-dev-org" required>
                </div>
                <div class="form-group">
                    <label>Username (Optional)</label>
                    <input type="text" id="new-conn-user" class="form-control" placeholder="e.g., user@domain.com">
                </div>
                <div class="form-group">
                    <label>Login / Instance URL</label>
                    <input type="text" id="new-conn-login-url" class="form-control" value="https://test.salesforce.com/" placeholder="e.g., https://test.salesforce.com/ or My Domain URL">
                </div>
                <div class="form-group">
                    <label>Org Type</label>
                    <select id="new-conn-type" class="form-control">
                        <option value="Sandbox">Sandbox</option>
                        <option value="Production">Production</option>
                        <option value="DevHub">DevHub</option>
                    </select>
                </div>
                <div class="form-group" style="margin-top: 8px;">
                    <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: normal;">
                        <input type="checkbox" id="new-conn-default"> Set as Default Org in Salesforce CLI
                    </label>
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 24px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">
                        <i class='bx bx-navigation'></i> Launch Browser Login
                    </button>
                </div>
            </form>
        `;
        this.open(html);
        this.bindOrgTypeLoginUrlSync('new-conn-type', 'new-conn-login-url');

        const selectEl = document.getElementById('new-conn-cred-select');
        if (selectEl) {
            selectEl.addEventListener('change', (e) => {
                const selectedId = parseInt(e.target.value, 10);
                const found = sfCredentials.find(c => c.id === selectedId);
                if (found) {
                    const orgType = this.inferOrgTypeFromUrl(found.login_url || '');
                    document.getElementById('new-conn-alias').value = found.label || '';
                    document.getElementById('new-conn-user').value = found.username || '';
                    document.getElementById('new-conn-type').value = orgType;
                    document.getElementById('new-conn-login-url').value = (found.login_url || '').trim() || this.defaultLoginUrlForOrgType(orgType);
                }
            });
        }

        document.getElementById('new-conn-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const alias = (document.getElementById('new-conn-alias').value || '').trim();
            const username = (document.getElementById('new-conn-user').value || '').trim();
            const login_url = (document.getElementById('new-conn-login-url').value || '').trim();
            const org_type = (document.getElementById('new-conn-type').value || '').trim();
            const set_default = document.getElementById('new-conn-default').checked;

            this.showAuthLoading(alias, 'Browser OAuth');
            onSubmit({ alias, username, login_url, org_type, set_default });
        });
    }

    showAuthLoading(alias, mode = 'Browser CLI Login') {
        const html = `
            <div style="text-align: center; padding: 40px 20px;">
                <div class="spinner" style="width: 50px; height: 50px; border: 4px solid rgba(255,255,255,0.1); border-top-color: var(--primary-color); border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 24px auto;"></div>
                <h3 style="margin-bottom: 12px; font-size: 1.25rem;">${api.escapeHtml(mode)}: ${api.escapeHtml(alias)}...</h3>
                <p style="color: var(--text-muted); font-size: 0.95rem; line-height: 1.5; max-width: 340px; margin: 0 auto;">
                    Launching browser UI for manual authentication (e.g., passkey login) and Salesforce CLI authorization...
                </p>
                <p style="color: var(--text-muted); font-size: 0.85rem; margin-top: 24px; font-style: italic;">
                    This modal will close automatically once complete.
                </p>
            </div>
        `;
        this.container.innerHTML = html;
        
        if (!document.getElementById('spinner-style')) {
            const style = document.createElement('style');
            style.id = 'spinner-style';
            style.innerHTML = `
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    showPathForm(path = null, onSubmit) {
        const isEdit = !!path;
        const html = `
            <h2 style="margin-bottom: 24px;">${isEdit ? 'Edit' : 'Map'} Local Path</h2>
            <form id="path-form">
                <div class="form-group">
                    <label>Absolute Path</label>
                    <input type="text" id="path-val" class="form-control" value="${path?.path || ''}" placeholder="e.g., /home/kritik/sfdc/ProjectName" required>
                </div>
                <div class="form-group">
                    <label>Label (Optional)</label>
                    <input type="text" id="path-label" class="form-control" value="${path?.label || ''}" placeholder="e.g., Frontend App">
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 32px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Path'}</button>
                </div>
            </form>
        `;
        this.open(html);
        document.getElementById('path-form').addEventListener('submit', (e) => {
            e.preventDefault();
            onSubmit({
                path: (document.getElementById('path-val').value || '').trim(),
                label: (document.getElementById('path-label').value || '').trim()
            });
        });
    }

    showTaskForm(task = null, onSubmit) {
        const isEdit = !!task;
        const html = `
            <h2 style="margin-bottom: 24px;">${isEdit ? 'Edit' : 'New'} Task</h2>
            <form id="task-form">
                <div class="form-group">
                    <label>Title</label>
                    <input type="text" id="task-title" class="form-control" value="${task?.title || ''}" required>
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="task-status" class="form-control">
                        <option value="To Do" ${task?.status === 'To Do' ? 'selected' : ''}>To Do</option>
                        <option value="In Progress" ${task?.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                        <option value="Done" ${task?.status === 'Done' ? 'selected' : ''}>Done</option>
                        <option value="Blocked" ${task?.status === 'Blocked' ? 'selected' : ''}>Blocked</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Priority</label>
                    <select id="task-priority" class="form-control">
                        <option value="Low" ${task?.priority === 'Low' ? 'selected' : ''}>Low</option>
                        <option value="Medium" ${task?.priority === 'Medium' || !task ? 'selected' : ''}>Medium</option>
                        <option value="High" ${task?.priority === 'High' ? 'selected' : ''}>High</option>
                        <option value="Critical" ${task?.priority === 'Critical' ? 'selected' : ''}>Critical</option>
                    </select>
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 32px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Task'}</button>
                </div>
            </form>
        `;
        this.open(html);
        document.getElementById('task-form').addEventListener('submit', (e) => {
            e.preventDefault();
            onSubmit({
                title: (document.getElementById('task-title').value || '').trim(),
                status: document.getElementById('task-status').value,
                priority: document.getElementById('task-priority').value
            });
        });
    }

    showCredentialForm(credential = null, isGlobal = false, onSubmit) {
        if (typeof isGlobal === 'function') {
            onSubmit = isGlobal;
            isGlobal = false;
        }
        const isEdit = !!credential;
        const html = `
            <h2 style="margin-bottom: 24px;">${isEdit ? 'Edit' : 'Add'} Credentials</h2>
            <form id="cred-form">
                <div class="form-group">
                    <label>Label</label>
                    <input type="text" id="cred-label" class="form-control" value="${api.escapeHtml(credential?.label || '')}" placeholder="e.g., Sandbox Admin" required>
                </div>
                <div class="form-group">
                    <label>Login URL</label>
                    <input type="url" id="cred-login-url" class="form-control" value="${api.escapeHtml(credential?.login_url || '')}" placeholder="e.g., https://login.salesforce.com">
                </div>
                <div class="form-group">
                    <label>${isGlobal ? 'Username' : 'SFDC Username'}</label>
                    <input type="text" id="cred-username" class="form-control" value="${api.escapeHtml(credential?.username || '')}" placeholder="e.g., user@domain.com" required>
                </div>
                <div class="form-group">
                    <label>${isGlobal ? 'Password' : 'SFDC Password'}</label>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <input type="password" id="cred-password" class="form-control" value="${api.escapeHtml(credential?.password || '')}" placeholder="Optional when using passkey login" style="flex: 1;">
                        <button type="button" class="btn-icon" onclick="const input = document.getElementById('cred-password'); input.type = input.type === 'password' ? 'text' : 'password';" style="padding: 12px;" title="Show/Hide Password"><i class='bx bx-show'></i></button>
                    </div>
                </div>
                <div class="form-group">
                    <label>Additional details</label>
                    <textarea id="cred-additional-details" class="form-control" rows="2" placeholder="e.g., Passkey notes, org hints, or additional details">${api.escapeHtml(credential?.additional_details || '')}</textarea>
                </div>
                <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 32px;">
                    <button type="button" class="btn btn-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Save Credentials'}</button>
                </div>
            </form>
        `;
        this.open(html);
        document.getElementById('cred-form').addEventListener('submit', (e) => {
            e.preventDefault();
            onSubmit({
                label: (document.getElementById('cred-label').value || '').trim(),
                login_url: (document.getElementById('cred-login-url').value || '').trim(),
                username: (document.getElementById('cred-username').value || '').trim(),
                password: (document.getElementById('cred-password').value || '').trim(),
                additional_details: (document.getElementById('cred-additional-details').value || '').trim()
            });
        });
    }
}

const modals = new ModalManager();
