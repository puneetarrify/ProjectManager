const LEGACY_V1_CONTENT_BY_TITLE = {
    'Task Repo & Git Author Setup': `For task XYZ we also need to update git repo
Github : https://github.com/CampUS-Stack/
Folder path : /home/kritik/github-cs/

Before committing any task, please configure the repository-local Git author as:
git config user.name "kritikgarg"
git config user.email "kritikgarg240194@gmail.com"
Then verify with:
git config user.name && git config user.email
Please ensure both the author and committer use this identity before pushing.
Use GitHub account : kritikgarg-cs

Use different branch and Before commit tell me what you are going to add`,
    'Update Timelogs & Worklog': 'update timelogs and worklog',
    'Create/Update Task Comments': 'create/update comments to post under task (avoid if already done)',
    'Next Actions from Feedback': 'what is next actions based on the recent feedback?',
    'Required Next Actions': 'what are required next actions based on the recent feedback?',
    'Work on This Step': 'work on this step',
    'Next Action Item': 'what is next action item?',
    'Preview Next Step': 'what will going to done in next step?',
    'Recap Previous Step': 'what was done in previous step?',
    'Action Items I Can Work On Now': 'list out the action items that i can work on for now',
    'Safety Check Before Proceeding': 'is it safe to proceed?',
    'Check If Step Is Read-Only': 'is this step going to fully read only?',
    'Review & Rename Screenshots': 'added ss so review & rename them',
    'Review & Rename Added Files': 'added files so review & rename them',
    "Today's Work Summary": "generate summary of today's work for this task",
    'Blog Cover Image Prompt': `Generate cover image for the post "TITLE".
Brand palette: white (#ffffff) bg, near-black (#101011) structure, blue-purple or indigo (#5235ef) accent, red (#e94560) sparingly. Flat vector, Behance-quality editorial. Cover: 1200x628px (16:9) — no title/headline text, UI labels and annotations OK.`
};

const DEFAULT_QUICK_COMMANDS = [
    {
        title: 'Task Repo & Git Author Setup',
        category: 'GitHub',
        item_type: 'prompt',
        url: 'https://github.com/CampUS-Stack/',
        description: 'Sets CampUS-Stack repo path, local Git author (kritikgarg), separate branch rule, and pre-commit review.',
        tags: 'github, git, author, branch, commit, kritikgarg, campus-stack, XYZ',
        is_pinned: 1,
        content: `For task XYZ, we also need to update the Git repository:
GitHub: https://github.com/CampUS-Stack/
Folder path: /mnt/arrify/github-cs/

Before committing any task, configure the repository-local Git author as:
git config user.name "kritikgarg"
git config user.email "kritikgarg240194@gmail.com"
Then verify with:
git config user.name && git config user.email
Ensure both the author and committer use this identity before pushing.
Use GitHub account: kritikgarg-cs

Use a separate branch, and before committing, tell me what you are going to add.`
    },
    {
        title: 'Moved GitHub Folder Paths',
        category: 'GitHub',
        item_type: 'prompt',
        url: '',
        description: 'Updated storage paths for github-cs and GITHUB folders after moving to /mnt/arrify/.',
        tags: 'github, path, moved, storage, arrify, github-cs, mnt',
        is_pinned: 0,
        content: `The old GitHub folders have been moved to new storage:
- /home/kritik/github-cs/ -> /mnt/arrify/github-cs/
- /home/kritik/GITHUB/ -> /mnt/arrify/GITHUB/

Please use the new paths under /mnt/arrify/ for any references, git operations, or file lookups.`
    },
    {
        title: 'Pre-Commit Status & Diff Preview',
        category: 'GitHub',
        item_type: 'prompt',
        url: '',
        description: 'Inspect branch, local Git author identity, and changed files before committing.',
        tags: 'git, status, diff, author, branch, pre-commit, XYZ',
        is_pinned: 0,
        content: 'Before committing or pushing, show git status, the active branch, the local git user.name and user.email, and a concise summary of all changed files for task XYZ.'
    },
    {
        title: 'Commit Message & PR Summary',
        category: 'GitHub',
        item_type: 'prompt',
        url: '',
        description: 'Generate a clear commit message and pull request description for the task.',
        tags: 'git, commit, pr, pull request, summary, XYZ',
        is_pinned: 0,
        content: 'Prepare a commit message and pull request summary for task XYZ covering what changed, why, and how it was tested.'
    },
    {
        title: 'Update Timelogs & Worklog',
        category: 'Timelog & Worklog',
        item_type: 'prompt',
        url: '',
        description: 'Prompt AI assistant to update task timelogs and worklog.',
        tags: 'timelog, worklog, tracking, hours',
        is_pinned: 1,
        content: 'Update the timelogs and worklog.'
    },
    {
        title: 'Create/Update Task Comments',
        category: 'Timelog & Worklog',
        item_type: 'prompt',
        url: '',
        description: 'Post or update comments under the task while avoiding duplicate posts.',
        tags: 'comments, task, post, update, timelog',
        is_pinned: 0,
        content: 'Create or update the comments to post under the task (skip if already done).'
    },
    {
        title: 'Draft Client-Ready Task Comment',
        category: 'Timelog & Worklog',
        item_type: 'prompt',
        url: '',
        description: 'Draft a concise status comment for ClickUp or client review.',
        tags: 'comment, client, clickup, status, handoff, XYZ',
        is_pinned: 0,
        content: 'Draft a concise, client-ready comment for task XYZ summarizing what was completed, what was verified, and any remaining next steps.'
    },
    {
        title: 'End-of-Day Handoff Note',
        category: 'Timelog & Worklog',
        item_type: 'prompt',
        url: '',
        description: 'Create an end-of-day worklog handoff with progress, blockers, and next steps.',
        tags: 'eod, handoff, worklog, daily, standup, XYZ',
        is_pinned: 0,
        content: 'Generate an end-of-day handoff note for task XYZ listing completed work, any blockers or open questions, and the exact next steps for tomorrow.'
    },
    {
        title: 'Review Task & Next Actions (Detailed)',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Review task with latest comments, share current status, and list required next actions.',
        tags: 'review, status, comments, feedback, next actions',
        is_pinned: 1,
        content: 'Kindly review the task along with the latest comments and share the current status, including any required next actions based on the recent feedback.'
    },
    {
        title: 'Explain Task, Status & Last Activity',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Explains the task simply, reviews latest comments/feedback, summarizes done vs pending, and notes when it was last worked on.',
        tags: 'explain, status, comments, feedback, completed, pending, last worked, recap',
        is_pinned: 0,
        content: 'First, explain the task in simple terms. Then review the latest comments and recent feedback to understand the current status. Tell me where we currently stand on this task, what has been completed, and what is still pending. Also, mention when we last worked on this task.'
    },
    {
        title: 'Next Actions from Feedback',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Quick check for next actions from recent feedback.',
        tags: 'next actions, feedback',
        is_pinned: 0,
        content: 'What are the next actions based on the recent feedback?'
    },
    {
        title: 'Required Next Actions',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Ask specifically for required next actions based on feedback.',
        tags: 'required, next actions, feedback',
        is_pinned: 0,
        content: 'What are the required next actions based on the recent feedback?'
    },
    {
        title: 'Work on This Step',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Instruct the AI model to proceed with the proposed step.',
        tags: 'execute, step, proceed, work',
        is_pinned: 1,
        content: 'Work on this step.'
    },
    {
        title: 'Next Action Item',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Ask what the immediate next action item is.',
        tags: 'next, action item, step',
        is_pinned: 0,
        content: 'What is the next action item?'
    },
    {
        title: 'Preview Next Step',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Ask what will be done in the upcoming step before proceeding.',
        tags: 'next step, preview, plan',
        is_pinned: 0,
        content: 'What will be done in the next step?'
    },
    {
        title: 'Recap Previous Step',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Summarize what was completed in the previous step.',
        tags: 'previous step, recap, summary',
        is_pinned: 0,
        content: 'What was done in the previous step?'
    },
    {
        title: 'Action Items I Can Work On Now',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'List manual or actionable items you can handle right now.',
        tags: 'action items, manual, checklist, todo',
        is_pinned: 0,
        content: 'List the action items that I can work on right now.'
    },
    {
        title: 'Safety Check Before Proceeding',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Verify whether it is safe to run the next operation.',
        tags: 'safe, safety, confirm, check',
        is_pinned: 1,
        content: 'Is it safe to proceed?'
    },
    {
        title: 'Check If Step Is Read-Only',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Confirm the step performs no destructive or write operations.',
        tags: 'read only, safe, verify',
        is_pinned: 0,
        content: 'Is this step going to be fully read-only?'
    },
    {
        title: 'Plan Step-by-Step Before Editing',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Ask the AI to explain its plan before modifying any code, files, or org data.',
        tags: 'plan, read-only, confirm, safe, step',
        is_pinned: 0,
        content: 'Do not edit any files or org records yet. Explain your plan step by step and wait for my confirmation before making any changes.'
    },
    {
        title: 'Salesforce Org & Deploy Safety Check',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Verify target org alias, sandbox vs production environment, and affected components before deploying.',
        tags: 'salesforce, deploy, org, sandbox, production, safety, XYZ',
        is_pinned: 0,
        content: 'Before deploying or modifying any Salesforce org for task XYZ, confirm the target org alias, whether it is a Sandbox or Production org, and list all components that will be affected.'
    },
    {
        title: 'Verify Changes & Run Checks',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Run tests or validation checks and report exact results.',
        tags: 'verify, test, qa, check, XYZ',
        is_pinned: 0,
        content: 'Verify the changes made for task XYZ, run the relevant tests or validation checks, and summarize the exact results.'
    },
    {
        title: 'Check Blockers & Required Approvals',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Surface missing permissions, credentials, dependencies, or approvals.',
        tags: 'blockers, permissions, credentials, approvals, dependencies, XYZ',
        is_pinned: 0,
        content: 'Are there any blockers, missing permissions, credentials, or approvals needed before completing task XYZ?'
    },
    {
        title: 'Update Task Context & Save Outputs',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Keep task context updated and store large CLI outputs cleanly in output/.',
        tags: 'context, worklog, output, cleanup, docs',
        is_pinned: 0,
        content: 'Update the task context with the latest findings and ensure any large CLI outputs are saved in the output/ folder with a concise summary here.'
    },
    {
        title: 'Review & Rename Screenshots',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Have AI inspect newly added screenshots and rename them clearly.',
        tags: 'screenshots, ss, review, rename',
        is_pinned: 0,
        content: 'I have added screenshots—please review and rename them clearly.'
    },
    {
        title: 'Review & Rename Added Files',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Have AI inspect newly added files and rename them clearly.',
        tags: 'files, review, rename',
        is_pinned: 0,
        content: 'I have added files—please review and rename them clearly.'
    },
    {
        title: "Today's Work Summary",
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'Generate a summary of work completed today for the task.',
        tags: 'summary, today, report, worklog',
        is_pinned: 0,
        content: "Generate a summary of today's work for this task."
    },
    {
        title: 'List Task Changes Pending Push',
        category: 'Task Workflow',
        item_type: 'prompt',
        url: '',
        description: 'List unpushed changes filtered by Git account and current task scope.',
        tags: 'git, push, changes, account, task',
        is_pinned: 0,
        content: 'Are there any changes that need to be pushed? Please list them based on the Git account, and include only the changes related to this task.'
    },
    {
        title: 'UD Daily Tasks (Notion)',
        category: 'Quick Links',
        item_type: 'link',
        url: 'https://app.notion.com/p/arrify/UD-Daily-Tasks-41c023c4482c808eae52f791c069f94b?source=copy_link',
        description: 'Arrify Notion page for UD Daily Tasks.',
        tags: 'notion, task page, daily tasks, arrify, link',
        is_pinned: 1,
        content: 'https://app.notion.com/p/arrify/UD-Daily-Tasks-41c023c4482c808eae52f791c069f94b?source=copy_link'
    },
    {
        title: 'Arrify TL;DR Shortcode',
        category: 'Blog Post',
        item_type: 'snippet',
        url: '',
        description: 'Shortcode wrapper for blog post TL;DR summary boxes.',
        tags: 'blog, shortcode, tldr, arrify, wordpress',
        is_pinned: 0,
        content: '[arrify_tldr]Your summary text here[/arrify_tldr]'
    },
    {
        title: 'Blog Cover Image Prompt',
        category: 'Blog Post',
        item_type: 'prompt',
        url: '',
        description: 'Generate a 1200x628 (16:9) flat vector editorial cover prompt using the Arrify palette.',
        tags: 'blog, cover, image, design, editorial, vector, TITLE',
        is_pinned: 0,
        content: `Generate a cover image for the post "TITLE".
Brand palette: white (#ffffff) background, near-black (#101011) structure, blue-purple or indigo (#5235ef) accent, and red (#e94560) used sparingly. Flat vector, Behance-quality editorial style. Cover size: 1200x628px (16:9) — no title/headline text; UI labels and annotations are OK.`
    },
    {
        title: 'Blog TL;DR & SEO Metadata',
        category: 'Blog Post',
        item_type: 'prompt',
        url: '',
        description: 'Generate an [arrify_tldr] summary box plus SEO meta title and description for a blog post.',
        tags: 'blog, seo, meta, tldr, summary, wordpress, TITLE',
        is_pinned: 0,
        content: 'For the blog post "TITLE", generate a concise [arrify_tldr] summary, an SEO meta title (under 60 characters), and a meta description (under 155 characters).'
    }
];

module.exports = { DEFAULT_QUICK_COMMANDS, LEGACY_V1_CONTENT_BY_TITLE };
