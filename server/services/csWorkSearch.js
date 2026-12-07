const fs = require('fs');
const path = require('path');

const DEFAULT_CS_WORK_ROOT = '/home/kritik/GITHUB/CS-Work';

/**
 * Normalize a user-supplied task ID (handles leading #, whitespace, or ClickUp URLs).
 */
function normalizeTaskId(rawInput) {
    let cleaned = String(rawInput || '').trim();
    if (!cleaned) return '';

    const urlMatch = cleaned.match(/\/t\/([a-z0-9]+)/i);
    if (urlMatch) {
        cleaned = urlMatch[1];
    }

    cleaned = cleaned.replace(/^#+/, '').trim();
    return cleaned.toLowerCase();
}

function readJsonSafe(filePath) {
    try {
        if (!fs.existsSync(filePath)) return null;
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
        return null;
    }
}

function getSubtaskFolderId(dirName) {
    const match = dirName.match(/^\d+-([a-z0-9]+)(?:-|$)/i);
    return match ? match[1].toLowerCase() : '';
}

function buildParentTaskInfo(clientName, taskDirName, taskFolderPath, parentMeta) {
    const fallbackId = taskDirName.split('-')[0].toLowerCase();
    return {
        taskId: parentMeta?.clickup_id || fallbackId,
        title: parentMeta?.title || taskDirName,
        status: parentMeta?.clickup_status || '',
        client: parentMeta?.child_client || clientName,
        folderName: taskDirName,
        folderPath: taskFolderPath
    };
}

/**
 * Search /home/kritik/GITHUB/CS-Work for a parent task or subtask by ClickUp ID.
 * When a subtask matches, returns the parent task folder as the target folderPath.
 */
function findTaskInCsWork(rawTaskId, csWorkRoot = process.env.CS_WORK_ROOT || DEFAULT_CS_WORK_ROOT) {
    const normalizedId = normalizeTaskId(rawTaskId);
    if (!normalizedId) {
        const err = new Error('Please enter a task ID.');
        err.statusCode = 400;
        throw err;
    }

    if (!fs.existsSync(csWorkRoot)) {
        return {
            found: false,
            searchedId: normalizedId,
            rootPath: csWorkRoot,
            message: `CS-Work directory not found at ${csWorkRoot}.`
        };
    }

    const clientEntries = fs.readdirSync(csWorkRoot, { withFileTypes: true });
    for (const clientEntry of clientEntries) {
        if (!clientEntry.isDirectory() || clientEntry.name.startsWith('.')) continue;

        const clientName = clientEntry.name;
        const tasksDir = path.join(csWorkRoot, clientName, 'tasks');
        if (!fs.existsSync(tasksDir)) continue;

        const taskEntries = fs.readdirSync(tasksDir, { withFileTypes: true });
        for (const taskEntry of taskEntries) {
            if (!taskEntry.isDirectory() || taskEntry.name.startsWith('.')) continue;

            const taskDirName = taskEntry.name;
            const taskFolderPath = path.join(tasksDir, taskDirName);
            const parentMeta = readJsonSafe(path.join(taskFolderPath, 'generated', 'meta.json'));
            const parentInfo = buildParentTaskInfo(clientName, taskDirName, taskFolderPath, parentMeta);

            const folderPrefixId = taskDirName.split('-')[0].toLowerCase();
            if (
                parentInfo.taskId.toLowerCase() === normalizedId ||
                folderPrefixId === normalizedId ||
                taskDirName.toLowerCase() === normalizedId
            ) {
                return {
                    found: true,
                    matchType: 'task',
                    ...parentInfo,
                    parentTask: parentInfo,
                    subtask: null
                };
            }

            const subtasksDir = path.join(taskFolderPath, 'generated', 'subtasks');
            if (!fs.existsSync(subtasksDir)) continue;

            const subtaskEntries = fs.readdirSync(subtasksDir, { withFileTypes: true });
            for (const subEntry of subtaskEntries) {
                if (!subEntry.isDirectory() || subEntry.name.startsWith('.')) continue;

                const subDirName = subEntry.name;
                const subFolderPath = path.join(subtasksDir, subDirName);
                const subMeta = readJsonSafe(path.join(subFolderPath, 'meta.json'));
                const subId = (subMeta?.clickup_id || getSubtaskFolderId(subDirName)).toLowerCase();

                if (subId === normalizedId || subDirName.toLowerCase() === normalizedId) {
                    const subtaskInfo = {
                        taskId: subMeta?.clickup_id || subId,
                        title: subMeta?.title || subDirName,
                        status: subMeta?.clickup_status || '',
                        folderName: subDirName,
                        folderPath: subFolderPath
                    };
                    return {
                        found: true,
                        matchType: 'subtask',
                        taskId: subtaskInfo.taskId,
                        title: subtaskInfo.title,
                        status: subtaskInfo.status || parentInfo.status,
                        client: subMeta?.child_client || parentInfo.client,
                        folderName: parentInfo.folderName,
                        folderPath: parentInfo.folderPath,
                        parentTask: parentInfo,
                        subtask: subtaskInfo
                    };
                }
            }
        }
    }

    return {
        found: false,
        searchedId: normalizedId,
        rootPath: csWorkRoot,
        message: `No task folder found for ID "${normalizedId}" in ${csWorkRoot}.`
    };
}

module.exports = { findTaskInCsWork, normalizeTaskId, DEFAULT_CS_WORK_ROOT };
