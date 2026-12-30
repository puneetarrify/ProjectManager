class App {
    constructor() {
        this.navIds = [
            'nav-dashboard',
            'nav-task-search',
            'nav-quick-access',
            'nav-credentials',
            'nav-cli',
            'nav-git',
            'nav-sf-release',
            'nav-image-converter',
            'nav-html-viewer',
            'nav-words-counter',
            'nav-text-compare',
            'nav-file-viewer'
        ];
        this.bindGlobalEvents();
        this.navigateHome();
    }

    setActiveNav(activeId) {
        this.navIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                if (id === activeId) {
                    el.classList.add('active');
                } else {
                    el.classList.remove('active');
                }
            }
        });

        const btnNew = document.getElementById('btn-new-project');
        if (btnNew) {
            btnNew.style.display = (activeId === 'nav-dashboard') ? 'inline-flex' : 'none';
        }
        const btnAntigravity = document.getElementById('btn-open-antigravity');
        if (btnAntigravity) {
            btnAntigravity.style.display = (activeId === 'nav-dashboard') ? 'inline-flex' : 'none';
        }
    }

    bindGlobalEvents() {
        const bindClick = (id, handler) => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('click', (e) => {
                    e.preventDefault();
                    handler();
                });
            }
        };

        bindClick('nav-dashboard', () => this.navigateHome());
        bindClick('nav-task-search', () => this.navigateTaskSearch());
        bindClick('nav-quick-access', () => this.navigateQuickAccess());
        bindClick('nav-credentials', () => this.navigateCredentials());
        bindClick('nav-cli', () => this.navigateCli());
        bindClick('nav-git', () => this.navigateGit());
        bindClick('nav-sf-release', () => this.navigateSalesforceRelease());
        bindClick('nav-image-converter', () => this.navigateImageConverter());
        bindClick('nav-html-viewer', () => this.navigateHtmlViewer());
        bindClick('nav-words-counter', () => this.navigateWordsCounter());
        bindClick('nav-text-compare', () => this.navigateTextCompare());
        bindClick('nav-file-viewer', () => this.navigateFileViewer());

        const btnNewProject = document.getElementById('btn-new-project');
        if (btnNewProject) {
            btnNewProject.addEventListener('click', () => {
                modals.showProjectForm(null, async (data) => {
                    try {
                        await api.createProject(data);
                        modals.close();
                        this.showToast('Project created successfully!');
                        this.navigateHome(); // Refresh
                    } catch (error) {
                        this.showToast(error.message, 'error');
                    }
                });
            });
        }

        const btnOpenAntigravity = document.getElementById('btn-open-antigravity');
        if (btnOpenAntigravity) {
            btnOpenAntigravity.addEventListener('click', async () => {
                const originalHtml = btnOpenAntigravity.innerHTML;
                btnOpenAntigravity.disabled = true;
                btnOpenAntigravity.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Opening...`;
                try {
                    await api.openIDE('antigravity');
                    this.showToast('Opening Antigravity IDE...', 'success');
                } catch (error) {
                    this.showToast(error.message, 'error');
                } finally {
                    btnOpenAntigravity.disabled = false;
                    btnOpenAntigravity.innerHTML = originalHtml;
                }
            });
        }
    }

    navigateHome() {
        this.setActiveNav('nav-dashboard');
        dashboard.render();
    }

    navigateTaskSearch() {
        this.setActiveNav('nav-task-search');
        taskSearch.render();
    }

    navigateQuickAccess() {
        this.setActiveNav('nav-quick-access');
        quickAccess.render();
    }

    navigateCredentials() {
        this.setActiveNav('nav-credentials');
        credentialsView.render();
    }

    navigateCli() {
        this.setActiveNav('nav-cli');
        cliActions.render();
    }

    navigateGit() {
        this.setActiveNav('nav-git');
        gitActions.render();
    }

    navigateSalesforceRelease() {
        this.setActiveNav('nav-sf-release');
        salesforceRelease.render();
    }

    navigateImageConverter() {
        this.setActiveNav('nav-image-converter');
        imageConverter.render();
    }

    navigateHtmlViewer() {
        this.setActiveNav('nav-html-viewer');
        htmlViewer.render();
    }

    navigateWordsCounter() {
        this.setActiveNav('nav-words-counter');
        wordsCounter.render();
    }

    navigateTextCompare() {
        this.setActiveNav('nav-text-compare');
        textCompare.render();
    }

    navigateFileViewer() {
        this.setActiveNav('nav-file-viewer');
        fileViewer.render();
    }

    navigateToProject(id) {
        this.setActiveNav(null);
        projectDetail.render(id);
    }

    showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.style.borderLeft = `4px solid ${type === 'success' ? 'var(--success-color)' : 'var(--danger-color)'}`;
        
        toast.innerHTML = `
            <div style="display: flex; align-items: center; gap: 8px;">
                <i class='bx ${type === 'success' ? 'bx-check-circle' : 'bx-error-circle'}'></i>
                <span>${message}</span>
            </div>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideIn 0.3s cubic-bezier(0.25, 0.8, 0.25, 1) reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});
