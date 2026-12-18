const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const IDE_CANDIDATES = {
    antigravity: [
        '/opt/antigravity-ide/antigravity-ide',
        '/usr/local/bin/antigravity-ide',
        '/opt/antigravity-ide/bin/antigravity-ide',
        '/usr/bin/antigravity-ide',
        path.join(os.homedir(), '.local/bin/antigravity'),
        '/usr/local/bin/antigravity',
        '/usr/bin/antigravity',
        'antigravity-ide',
        'antigravity'
    ],
    vscode: [
        '/usr/share/code/code',
        '/usr/bin/code',
        '/usr/share/code/bin/code',
        '/usr/local/bin/code',
        'code'
    ],
    intellij: [
        path.join(os.homedir(), '.local/share/JetBrains/Toolbox/scripts/idea'),
        '/usr/local/bin/idea',
        '/usr/bin/idea',
        '/snap/bin/intellij-idea-community',
        '/snap/bin/intellij-idea-ultimate',
        'idea'
    ]
};

/**
 * Resolve the first existing executable path for the requested IDE,
 * falling back to the bare command name on PATH.
 */
function resolveIdeExecutable(ide) {
    const key = IDE_CANDIDATES[ide] ? ide : 'intellij';
    const candidates = IDE_CANDIDATES[key];

    for (const candidate of candidates) {
        if (path.isAbsolute(candidate) && fs.existsSync(candidate)) {
            return candidate;
        }
    }

    // Fall back to command name in PATH
    return candidates[candidates.length - 1];
}

/**
 * Build a clean environment for launching desktop IDEs so Node/npm/VSCode/Electron
 * parent process variables cannot interfere with the IDE CLI.
 */
function buildCleanIdeEnv() {
    const allowedKeys = [
        'HOME', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'PATH',
        'DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY',
        'XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS',
        'LANG', 'LC_ALL', 'LC_CTYPE'
    ];
    const env = {};
    for (const key of allowedKeys) {
        if (process.env[key] !== undefined) {
            env[key] = process.env[key];
        }
    }
    if (!env.DISPLAY && !env.WAYLAND_DISPLAY) {
        env.DISPLAY = ':0';
    }
    return env;
}

/**
 * Open a local directory/file (or a new window if targetPath is omitted) in the specified IDE.
 * Validates that targetPath exists when provided and reports spawn/exit failures.
 */
function openInIDE(targetPath, ide, options = {}) {
    return new Promise((resolve, reject) => {
        if (targetPath !== null && targetPath !== undefined && targetPath !== '') {
            if (!fs.existsSync(targetPath)) {
                const err = new Error(`Target path does not exist: ${targetPath}`);
                err.statusCode = 404;
                return reject(err);
            }
        }

        const executable = resolveIdeExecutable(ide);
        const args = [];
        if (ide === 'antigravity') {
            args.push('--no-sandbox');
            if (targetPath) {
                if (options.newWindow) {
                    args.push('--new-window');
                } else if (options.reuseWindow) {
                    args.push('--reuse-window');
                }
                args.push(targetPath);
            } else {
                args.push('--new-window');
            }
        } else if (ide === 'vscode') {
            args.push('--new-window');
            if (targetPath) {
                args.push(targetPath);
            }
        } else if (targetPath) {
            args.push(targetPath);
        }
        const env = buildCleanIdeEnv();

        const child = spawn(executable, args, {
            detached: true,
            stdio: ['ignore', 'pipe', 'pipe'],
            env
        });

        let stdout = '';
        let stderr = '';
        let settled = false;

        if (child.stdout) {
            child.stdout.on('data', (chunk) => {
                if (!settled && stdout.length < 4096) {
                    stdout += chunk.toString();
                }
            });
        }
        if (child.stderr) {
            child.stderr.on('data', (chunk) => {
                if (!settled && stderr.length < 4096) {
                    stderr += chunk.toString();
                }
            });
        }

        const envSummary = {
            HOME: env.HOME || null,
            DISPLAY: env.DISPLAY || null,
            XDG_RUNTIME_DIR: env.XDG_RUNTIME_DIR || null,
            XAUTHORITY: env.XAUTHORITY || null,
            XDG_CONFIG_HOME: env.XDG_CONFIG_HOME || null,
            WAYLAND_DISPLAY: env.WAYLAND_DISPLAY || null
        };

        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                child.stdout?.unref?.();
                child.stderr?.unref?.();
                child.unref();
                resolve({ executable, args, targetPath, timedOut: true, envSummary, stderr: stderr.trim() });
            }
        }, 5000);

        child.on('error', (err) => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                reject(new Error(`Failed to launch ${ide} (${executable}): ${err.message}`));
            } else {
                console.error(`[ideLauncher] Late spawn error for ${ide}:`, err);
            }
        });

        child.on('exit', (code) => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                if (code === 0) {
                    resolve({ executable, args, targetPath, exitCode: 0, stdout: stdout.trim(), stderr: stderr.trim(), envSummary });
                } else {
                    const details = stderr.trim() || stdout.trim() || `Exited with code ${code}`;
                    reject(new Error(`Failed to open in ${ide} (${executable}): ${details}`));
                }
            } else if (code !== 0) {
                console.error(`[ideLauncher] Late exit (${code}) for ${ide}:`, stderr.trim() || stdout.trim());
            }
        });
    });
}

module.exports = { openInIDE, resolveIdeExecutable };
