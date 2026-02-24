const SHEETS = {
  USERS: 'Users',
  ISSUES: 'Issues',
  COMMENTS: 'Comments',
  STEPS: 'SolutionSteps',
  ASSIGNMENTS: 'Assignments',
  FILES: 'Files',
  ACTIVITY: 'ActivityLog'
};

const HEADERS = {
  USERS: ['id', 'employeeCode', 'name', 'role', 'department', 'email', 'active'],
  ISSUES: [
    'id', 'createdAt', 'createdBy', 'title', 'description', 'status', 'priority',
    'assignedTo', 'complainantName', 'department', 'dueDate', 'resolutionSummary', 'closedAt'
  ],
  COMMENTS: ['id', 'issueId', 'authorId', 'comment', 'createdAt'],
  STEPS: ['id', 'issueId', 'stepOrder', 'stepTitle', 'stepDetails', 'done', 'updatedAt'],
  ASSIGNMENTS: ['id', 'issueId', 'employeeId', 'assignedBy', 'note', 'assignedAt'],
  FILES: ['id', 'issueId', 'uploadedBy', 'name', 'url', 'mimeType', 'driveFileId', 'uploadedAt'],
  ACTIVITY: ['id', 'issueId', 'action', 'actorId', 'details', 'createdAt']
};

const ROLES = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  SUPERVISOR: 'Supervisor',
  AGENT: 'Agent',
  EMPLOYEE: 'Employee'
};

const STATUS = {
  OPEN: 'Open',
  TRIAGE: 'Triage',
  IN_PROGRESS: 'In Progress',
  WAITING: 'Waiting',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed'
};

const PRIORITY = ['Low', 'Medium', 'High', 'Urgent'];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Employee Service Tracker')
    .addItem('Initialize sheets', 'initializeSystem')
    .addItem('Seed sample data', 'seedSampleData')
    .addItem('Open web app', 'showSidebar')
    .addToUi();
}

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Employee Service Tracker')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function showSidebar() {
  SpreadsheetApp.getUi().showSidebar(
    HtmlService.createTemplateFromFile('Index').evaluate().setTitle('Employee Service Tracker')
  );
}

function initializeSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach((key) => ensureSheetWithHeaders_(ss, SHEETS[key], HEADERS[key]));
  SpreadsheetApp.getUi().alert('Sheets initialized successfully ✅');
}

function seedSampleData() {
  const users = readTable_(SHEETS.USERS);
  if (users.length === 0) {
    [
      { id: 'USR-1001', employeeCode: 'EMP001', name: 'Ali Ahmed', role: ROLES.MANAGER, department: 'Employee Service', email: 'ali@example.com', active: true },
      { id: 'USR-1002', employeeCode: 'EMP002', name: 'Mona Salah', role: ROLES.AGENT, department: 'Employee Service', email: 'mona@example.com', active: true },
      { id: 'USR-1003', employeeCode: 'EMP003', name: 'Sara Adel', role: ROLES.EMPLOYEE, department: 'Finance', email: 'sara@example.com', active: true },
      { id: 'USR-1004', employeeCode: 'EMP004', name: 'Khaled Omar', role: ROLES.AGENT, department: 'Employee Service', email: 'khaled@example.com', active: true }
    ].forEach((user) => appendRowObject_(SHEETS.USERS, HEADERS.USERS, user));
  }

  const issues = readTable_(SHEETS.ISSUES);
  if (issues.length === 0) {
    const now = new Date().toISOString();
    appendRowObject_(SHEETS.ISSUES, HEADERS.ISSUES, {
      id: 'ISS-1001', createdAt: now, createdBy: 'USR-1003', title: 'Laptop not connecting to VPN',
      description: 'Cannot access internal systems from home.', status: STATUS.OPEN, priority: 'High',
      assignedTo: 'USR-1002', complainantName: 'Sara Adel', department: 'Finance', dueDate: '', resolutionSummary: '', closedAt: ''
    });
    appendRowObject_(SHEETS.ASSIGNMENTS, HEADERS.ASSIGNMENTS, {
      id: 'ASN-1001', issueId: 'ISS-1001', employeeId: 'USR-1002', assignedBy: 'USR-1001', note: 'Please handle today', assignedAt: now
    });
    appendActivity_('ISS-1001', 'Issue created', 'USR-1003', 'Sample seeded issue');
  }

  return 'Seed data inserted/refreshed.';
}

function loginByEmployeeCode(employeeCode) {
  assertString_(employeeCode, 'Employee code is required');
  const user = readTable_(SHEETS.USERS).find((u) => u.employeeCode === employeeCode && normalizeBoolean_(u.active));
  if (!user) throw new Error('Employee code not found or inactive.');
  return user;
}

function getAppData(employeeCode) {
  const user = loginByEmployeeCode(employeeCode);
  const users = readTable_(SHEETS.USERS);
  const issues = readTable_(SHEETS.ISSUES).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const comments = readTable_(SHEETS.COMMENTS);
  const steps = readTable_(SHEETS.STEPS);
  const files = readTable_(SHEETS.FILES);
  const assignments = readTable_(SHEETS.ASSIGNMENTS);
  const activity = readTable_(SHEETS.ACTIVITY);

  const visibleIssues = isManager_(user)
    ? issues
    : issues.filter((issue) => issue.createdBy === user.id || issue.assignedTo === user.id);

  const workload = buildWorkload_(issues, users);

  return {
    currentUser: user,
    users,
    statuses: Object.values(STATUS),
    priorities: PRIORITY,
    issues: visibleIssues,
    comments,
    steps,
    files,
    assignments,
    activity,
    workload,
    dashboard: {
      total: visibleIssues.length,
      open: visibleIssues.filter((i) => [STATUS.OPEN, STATUS.TRIAGE, STATUS.IN_PROGRESS, STATUS.WAITING].includes(i.status)).length,
      resolved: visibleIssues.filter((i) => i.status === STATUS.RESOLVED || i.status === STATUS.CLOSED).length,
      urgent: visibleIssues.filter((i) => i.priority === 'Urgent').length
    }
  };
}

function createIssue(payload) {
  validateIssuePayload_(payload);
  const user = loginByEmployeeCode(payload.employeeCode);

  const issue = {
    id: createId_('ISS'),
    createdAt: new Date().toISOString(),
    createdBy: user.id,
    title: payload.title,
    description: payload.description,
    status: STATUS.OPEN,
    priority: PRIORITY.includes(payload.priority) ? payload.priority : 'Medium',
    assignedTo: payload.assignedTo || '',
    complainantName: payload.complainantName || user.name,
    department: payload.department || user.department,
    dueDate: payload.dueDate || '',
    resolutionSummary: '',
    closedAt: ''
  };

  appendRowObject_(SHEETS.ISSUES, HEADERS.ISSUES, issue);
  appendActivity_(issue.id, 'Issue created', user.id, issue.title);

  if (issue.assignedTo) {
    appendAssignment_(issue.id, issue.assignedTo, user.id, payload.assignmentNote || 'Assigned at creation');
  }

  return issue;
}

function assignIssue(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.issueId, 'Issue id is required');
  assertString_(payload.assignedTo, 'Assigned employee is required');

  const actor = loginByEmployeeCode(payload.employeeCode);
  if (!isManager_(actor)) throw new Error('Only managers can re-assign issues.');

  const issue = updateRowById_(SHEETS.ISSUES, HEADERS.ISSUES, payload.issueId, (row) => {
    row.assignedTo = payload.assignedTo;
    if (row.status === STATUS.OPEN) row.status = STATUS.TRIAGE;
    return row;
  });

  appendAssignment_(payload.issueId, payload.assignedTo, actor.id, payload.note || 'Manager assignment');
  appendActivity_(payload.issueId, 'Issue assigned', actor.id, `Assigned to ${payload.assignedTo}`);

  return issue;
}

function updateIssueStatus(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.issueId, 'Issue id is required');
  assertString_(payload.status, 'Status is required');

  const actor = loginByEmployeeCode(payload.employeeCode);
  const validStatuses = Object.values(STATUS);
  if (!validStatuses.includes(payload.status)) throw new Error('Invalid status');

  const updated = updateRowById_(SHEETS.ISSUES, HEADERS.ISSUES, payload.issueId, (row) => {
    if (!canEditIssue_(actor, row)) throw new Error('You do not have permission to change this issue.');
    row.status = payload.status;
    if (payload.status === STATUS.CLOSED) row.closedAt = new Date().toISOString();
    if (payload.resolutionSummary !== undefined) row.resolutionSummary = payload.resolutionSummary;
    return row;
  });

  appendActivity_(payload.issueId, 'Status changed', actor.id, `New status: ${payload.status}`);
  return updated;
}

function addIssueComment(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.issueId, 'Issue id is required');
  assertString_(payload.comment, 'Comment is required');

  const user = loginByEmployeeCode(payload.employeeCode);
  const issue = getById_(SHEETS.ISSUES, payload.issueId);
  if (!issue || !canViewIssue_(user, issue)) throw new Error('Issue not found or inaccessible.');

  const record = {
    id: createId_('CMT'),
    issueId: payload.issueId,
    authorId: user.id,
    comment: payload.comment,
    createdAt: new Date().toISOString()
  };

  appendRowObject_(SHEETS.COMMENTS, HEADERS.COMMENTS, record);
  appendActivity_(payload.issueId, 'Comment added', user.id, payload.comment.slice(0, 80));
  return record;
}

function addSolutionStep(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.issueId, 'Issue id is required');
  assertString_(payload.stepTitle, 'Step title is required');

  const actor = loginByEmployeeCode(payload.employeeCode);
  const issue = getById_(SHEETS.ISSUES, payload.issueId);
  if (!issue || !canEditIssue_(actor, issue)) throw new Error('Issue not found or you cannot update it.');

  const step = {
    id: createId_('STP'),
    issueId: payload.issueId,
    stepOrder: String(readTable_(SHEETS.STEPS).filter((s) => s.issueId === payload.issueId).length + 1),
    stepTitle: payload.stepTitle,
    stepDetails: payload.stepDetails || '',
    done: false,
    updatedAt: new Date().toISOString()
  };

  appendRowObject_(SHEETS.STEPS, HEADERS.STEPS, step);
  appendActivity_(payload.issueId, 'Solution step added', actor.id, payload.stepTitle);
  return step;
}

function toggleSolutionStep(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.stepId, 'Step id is required');

  const actor = loginByEmployeeCode(payload.employeeCode);
  const step = updateRowById_(SHEETS.STEPS, HEADERS.STEPS, payload.stepId, (row) => {
    const issue = getById_(SHEETS.ISSUES, row.issueId);
    if (!issue || !canEditIssue_(actor, issue)) throw new Error('Step cannot be updated.');
    row.done = !normalizeBoolean_(row.done);
    row.updatedAt = new Date().toISOString();
    appendActivity_(row.issueId, 'Solution step toggled', actor.id, `${row.stepTitle} => ${row.done}`);
    return row;
  });

  return step;
}

function uploadIssueFile(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.issueId, 'Issue id is required');
  assertString_(payload.fileName, 'File name is required');
  assertString_(payload.base64Data, 'File data is required');
  assertString_(payload.mimeType, 'File type is required');

  const actor = loginByEmployeeCode(payload.employeeCode);
  const issue = getById_(SHEETS.ISSUES, payload.issueId);
  if (!issue || !canViewIssue_(actor, issue)) throw new Error('Issue not found or inaccessible.');

  const folder = getOrCreateStorageFolder_();
  const blob = Utilities.newBlob(Utilities.base64Decode(payload.base64Data), payload.mimeType, payload.fileName);
  const driveFile = folder.createFile(blob);

  const record = {
    id: createId_('FIL'),
    issueId: payload.issueId,
    uploadedBy: actor.id,
    name: payload.fileName,
    url: driveFile.getUrl(),
    mimeType: payload.mimeType,
    driveFileId: driveFile.getId(),
    uploadedAt: new Date().toISOString()
  };

  appendRowObject_(SHEETS.FILES, HEADERS.FILES, record);
  appendActivity_(payload.issueId, 'File uploaded', actor.id, payload.fileName);
  return record;
}

function createUser(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.adminEmployeeCode, 'Admin employee code is required');
  assertString_(payload.name, 'Name is required');
  assertString_(payload.role, 'Role is required');

  const admin = loginByEmployeeCode(payload.adminEmployeeCode);
  if (!isManager_(admin)) throw new Error('Only managers/admin can create users.');

  if (readTable_(SHEETS.USERS).some((u) => u.employeeCode === payload.employeeCode)) {
    throw new Error('Employee code already exists.');
  }

  const user = {
    id: createId_('USR'),
    employeeCode: payload.employeeCode,
    name: payload.name,
    role: payload.role,
    department: payload.department || '',
    email: payload.email || '',
    active: true
  };

  appendRowObject_(SHEETS.USERS, HEADERS.USERS, user);
  return user;
}

function canEditIssue_(user, issue) {
  return isManager_(user) || issue.createdBy === user.id || issue.assignedTo === user.id;
}

function canViewIssue_(user, issue) {
  return canEditIssue_(user, issue);
}

function isManager_(user) {
  return [ROLES.ADMIN, ROLES.MANAGER, ROLES.SUPERVISOR].includes(user.role);
}

function appendAssignment_(issueId, employeeId, assignedBy, note) {
  appendRowObject_(SHEETS.ASSIGNMENTS, HEADERS.ASSIGNMENTS, {
    id: createId_('ASN'),
    issueId,
    employeeId,
    assignedBy,
    note: note || '',
    assignedAt: new Date().toISOString()
  });
}

function appendActivity_(issueId, action, actorId, details) {
  appendRowObject_(SHEETS.ACTIVITY, HEADERS.ACTIVITY, {
    id: createId_('ACT'),
    issueId,
    action,
    actorId,
    details: details || '',
    createdAt: new Date().toISOString()
  });
}

function buildWorkload_(issues, users) {
  const serviceUsers = users.filter((u) => [ROLES.AGENT, ROLES.MANAGER, ROLES.SUPERVISOR, ROLES.ADMIN].includes(u.role));
  return serviceUsers.map((u) => {
    const assigned = issues.filter((i) => i.assignedTo === u.id && i.status !== STATUS.CLOSED);
    return {
      userId: u.id,
      name: u.name,
      role: u.role,
      activeIssues: assigned.length,
      urgentIssues: assigned.filter((i) => i.priority === 'Urgent' || i.priority === 'High').length
    };
  }).sort((a, b) => a.activeIssues - b.activeIssues);
}

function validateIssuePayload_(payload) {
  assertString_(payload.employeeCode, 'Employee code is required');
  assertString_(payload.title, 'Title is required');
  assertString_(payload.description, 'Description is required');
}

function ensureSheetWithHeaders_(spreadsheet, sheetName, headers) {
  let sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) sheet = spreadsheet.insertSheet(sheetName);

  const existingHeaderValues = sheet.getLastColumn() > 0
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].filter(Boolean)
    : [];

  if (existingHeaderValues.join('|') !== headers.join('|')) {
    sheet.clear();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
}

function readTable_(sheetName) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues();
  const headers = values[0];

  return values.slice(1).map((row) => {
    const item = {};
    headers.forEach((header, idx) => {
      item[header] = row[idx];
    });
    return item;
  });
}

function appendRowObject_(sheetName, headers, record) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet ${sheetName} not found. Run initializeSystem first.`);
  const row = headers.map((header) => record[header] ?? '');
  sheet.appendRow(row);
}

function getById_(sheetName, id) {
  return readTable_(sheetName).find((row) => row.id === id) || null;
}

function updateRowById_(sheetName, headers, id, updater) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) throw new Error(`${sheetName} is empty.`);

  const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length);
  const values = range.getValues();
  const idIndex = headers.indexOf('id');

  for (let i = 0; i < values.length; i++) {
    if (values[i][idIndex] === id) {
      const current = headers.reduce((obj, key, idx) => {
        obj[key] = values[i][idx];
        return obj;
      }, {});
      const updated = updater(current);
      values[i] = headers.map((key) => updated[key] ?? '');
      range.setValues(values);
      return updated;
    }
  }

  throw new Error(`Record ${id} not found in ${sheetName}.`);
}

function createId_(prefix) {
  return `${prefix}-${Utilities.getUuid().slice(0, 8)}`;
}

function assertString_(value, message) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(message);
}

function normalizeBoolean_(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return Boolean(value);
}

function getOrCreateStorageFolder_() {
  const folderName = 'Employee Service Tracker Files';
  const folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}
