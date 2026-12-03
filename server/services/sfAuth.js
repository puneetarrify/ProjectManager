const fs = require('fs');
const os = require('os');
const path = require('path');
const { URL } = require('url');
const { execFile } = require('child_process');
const db = require('../db');

const GENERIC_SF_HOSTS = new Set(['login.salesforce.com', 'test.salesforce.com']);
let activeWebLogin = false;

/**
 * Normalize a login/instance URL to a valid https/http URL string,
 * falling back to standard Salesforce Production or Sandbox login URLs.
 */
function normalizeUrl(rawUrl, orgType = 'Production') {
    const trimmed = (rawUrl || '').trim();
    if (trimmed) {
        const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
        try {
            return new URL(withScheme).toString();
        } catch (err) {
            // Fall through to orgType default
        }
    }
    if (orgType === 'Sandbox' || orgType === 'Scratch') {
        return 'https://test.salesforce.com/';
    }
    return 'https://login.salesforce.com/';
}

/**
 * Extract the origin (scheme + host) to pass as `--instance-url` to `sf org login web`.
 */
function getInstanceOrigin(loginUrl, orgType = 'Production') {
    const normalized = normalizeUrl(loginUrl, orgType);
    return new URL(normalized).origin;
}

function isGenericSalesforceLoginUrl(urlString) {
    try {
        const parsed = new URL(urlString);
        return GENERIC_SF_HOSTS.has(parsed.hostname.toLowerCase());
    } catch (err) {
        return false;
    }
}

/**
 * Read non-secret org metadata (instanceUrl, loginUrl, orgId, username) from ~/.sfdx.
 */
function getLocalOrgMetadata(alias = '', username = '') {
    try {
        const sfdxDir = path.join(os.homedir(), '.sfdx');
        let resolvedUsername = (username || '').trim();

        const cleanAlias = (alias || '').trim();
        const aliasPath = path.join(sfdxDir, 'alias.json');
        if (!resolvedUsername && cleanAlias && fs.existsSync(aliasPath)) {
            const aliasData = JSON.parse(fs.readFileSync(aliasPath, 'utf8'));
            const orgs = aliasData.orgs || {};
            if (orgs[cleanAlias]) {
                resolvedUsername = orgs[cleanAlias];
            } else {
                const matchedKey = Object.keys(orgs).find((k) => k.toLowerCase() === cleanAlias.toLowerCase());
                if (matchedKey) {
                    resolvedUsername = orgs[matchedKey];
                }
            }
        }

        if (!resolvedUsername) return null;

        const authFilePath = path.join(sfdxDir, `${resolvedUsername}.json`);
        if (!fs.existsSync(authFilePath)) return null;

        const authData = JSON.parse(fs.readFileSync(authFilePath, 'utf8'));
        return {
            username: authData.username || resolvedUsername,
            orgId: authData.orgId || '',
            instanceUrl: authData.instanceUrl || '',
            loginUrl: authData.loginUrl || '',
            isSandbox: Boolean(authData.isSandbox),
            isDevHub: Boolean(authData.isDevHub)
        };
    } catch (err) {
        console.warn('Unable to read local sfdx org metadata:', err.message);
        return null;
    }
}

/**
 * Resolve the browser login screen URL for an SFDC connection so the user can sign in with a passkey.
 */
function resolveLoginScreenUrl(conn, cred = null) {
    const orgType = conn?.org_type || 'Production';
    const rawCredUrl = (cred?.login_url || '').trim();

    if (rawCredUrl) {
        const normalizedCredUrl = normalizeUrl(rawCredUrl, orgType);
        if (!isGenericSalesforceLoginUrl(normalizedCredUrl)) {
            return normalizedCredUrl;
        }
    }

    const localMeta = getLocalOrgMetadata(conn?.alias, conn?.username);
    if (localMeta?.instanceUrl) {
        return normalizeUrl(localMeta.instanceUrl, orgType);
    }
    if (localMeta?.loginUrl) {
        return normalizeUrl(localMeta.loginUrl, orgType);
    }

    if (rawCredUrl) {
        return normalizeUrl(rawCredUrl, orgType);
    }

    return normalizeUrl('', orgType);
}

/**
 * Open a URL in the user's default system browser without shell interpolation.
 */
function openUrlInBrowser(url) {
    return new Promise((resolve, reject) => {
        let bin;
        let args;
        if (process.platform === 'darwin') {
            bin = 'open';
            args = [url];
        } else if (process.platform === 'win32') {
            bin = 'cmd';
            args = ['/c', 'start', '', url];
        } else {
            bin = 'xdg-open';
            args = [url];
        }

        execFile(bin, args, (error, stdout, stderr) => {
            if (error) {
                console.error('Error opening browser:', error || stderr);
                return reject(error);
            }
            resolve({ stdout, stderr });
        });
    });
}

function saveOrUpdateConnection({ projectId, alias, username, orgType, orgId }) {
    const cleanAlias = alias.trim();
    const existing = db.prepare('SELECT id FROM sfdc_connections WHERE project_id = ? AND LOWER(alias) = LOWER(?)').get(projectId, cleanAlias);

    if (existing) {
        db.prepare('UPDATE sfdc_connections SET username = ?, org_type = ?, org_id = ? WHERE id = ?')
            .run(username || '', orgType || 'Production', orgId || '', existing.id);
        return existing.id;
    }

    const info = db.prepare('INSERT INTO sfdc_connections (project_id, alias, username, org_type, org_id) VALUES (?, ?, ?, ?, ?)')
        .run(projectId, cleanAlias, username || '', orgType || 'Production', orgId || '');
    return info.lastInsertRowid;
}

function execSfCommand(args) {
    return new Promise((resolve, reject) => {
        execFile('sf', args, { env: process.env, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
            if (error) {
                const details = (stderr || stdout || error.message || '').trim();
                return reject(new Error(details));
            }
            resolve({ stdout, stderr });
        });
    });
}

/**
 * Authenticate an org via browser UI (`sf org login web`) so the user can complete passkey/MFA login manually.
 */
async function loginWithBrowser({ projectId = null, alias, username = '', login_url = '', org_type = '', set_default = false } = {}) {
    const cleanAlias = (alias || '').trim();
    if (!cleanAlias) {
        throw new Error('Org Alias is required for Salesforce CLI login');
    }

    if (activeWebLogin) {
        throw new Error('A Salesforce CLI browser login is already in progress. Please finish or close it before starting another.');
    }

    const cleanLoginUrl = (login_url || '').trim();
    let cleanOrgType = (org_type || '').trim();
    if (!cleanOrgType) {
        cleanOrgType = (cleanLoginUrl.includes('test.salesforce.com') || cleanLoginUrl.includes('.sandbox.'))
            ? 'Sandbox'
            : 'Production';
    }

    const instanceUrl = getInstanceOrigin(cleanLoginUrl, cleanOrgType);
    const args = ['org', 'login', 'web', '--alias', cleanAlias, '--instance-url', instanceUrl, '--json'];

    if (cleanOrgType === 'DevHub') {
        args.push('--set-default-dev-hub');
    }
    if (set_default) {
        args.push('--set-default');
    }

    activeWebLogin = true;
    let loginStdout = '';
    try {
        const res = await execSfCommand(args);
        loginStdout = res.stdout || '';
    } catch (err) {
        if (/EADDRINUSE|1717/i.test(err.message)) {
            throw new Error('Port 1717 is busy from another Salesforce CLI login session. Close the previous login and try again.');
        }
        throw new Error(`Browser CLI authentication failed: ${err.message}`);
    } finally {
        activeWebLogin = false;
    }

    let finalUsername = (username || '').trim();
    let orgId = '';
    let finalInstanceUrl = instanceUrl;

    try {
        const parsed = JSON.parse(loginStdout);
        if (parsed.result) {
            finalUsername = parsed.result.username || finalUsername;
            orgId = parsed.result.orgId || parsed.result.id || orgId;
            finalInstanceUrl = parsed.result.instanceUrl || finalInstanceUrl;
        }
    } catch (err) {
        // Fallback to local metadata or sf org display below
    }

    if (!finalUsername || !orgId) {
        const localMeta = getLocalOrgMetadata(cleanAlias, finalUsername);
        if (localMeta) {
            finalUsername = localMeta.username || finalUsername;
            orgId = localMeta.orgId || orgId;
            finalInstanceUrl = localMeta.instanceUrl || finalInstanceUrl;
        }
    }

    if (!finalUsername || !orgId) {
        try {
            const { stdout: displayStdout } = await execSfCommand(['org', 'display', '-o', cleanAlias, '--json']);
            const parsedDisplay = JSON.parse(displayStdout);
            if (parsedDisplay.result) {
                finalUsername = parsedDisplay.result.username || finalUsername;
                orgId = parsedDisplay.result.id || parsedDisplay.result.orgId || orgId;
                finalInstanceUrl = parsedDisplay.result.instanceUrl || finalInstanceUrl;
            }
        } catch (dispErr) {
            console.warn('Unable to fetch sf org display details after login:', dispErr.message);
        }
    }

    let connectionId = null;
    const numericProjectId = Number(projectId);
    if (Number.isInteger(numericProjectId) && numericProjectId > 0) {
        connectionId = saveOrUpdateConnection({
            projectId: numericProjectId,
            alias: cleanAlias,
            username: finalUsername,
            orgType: cleanOrgType,
            orgId
        });
    }

    return {
        connectionId,
        alias: cleanAlias,
        username: finalUsername,
        instanceUrl: finalInstanceUrl,
        orgId,
        orgType: cleanOrgType
    };
}

module.exports = {
    getLocalOrgMetadata,
    resolveLoginScreenUrl,
    openUrlInBrowser,
    saveOrUpdateConnection,
    loginWithBrowser
};
