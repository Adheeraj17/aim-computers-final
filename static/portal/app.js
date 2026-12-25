const form = document.getElementById("crudStudentForm");
const formHeading = document.getElementById("formHeading");
const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");
const editModeBanner = document.getElementById("editModeBanner");
const editModeIdLabel = document.getElementById("editModeIdLabel");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const generateIdBtn = document.getElementById("generateIdBtn");

const lookupQuery = document.getElementById("lookupQuery");
const studentLookupList = document.getElementById("studentLookupList");
const lookupLoadBtn = document.getElementById("lookupLoadBtn");
const lookupDeleteBtn = document.getElementById("lookupDeleteBtn");
const lookupMatches = document.getElementById("lookupMatches");
const formDeleteByIdBtn = document.getElementById("formDeleteByIdBtn");

const fieldId = document.getElementById("fieldId");
const fieldName = document.getElementById("fieldName");
const fieldAddress = document.getElementById("fieldAddress");
const fieldPhone = document.getElementById("fieldPhone");
const fieldGmail = document.getElementById("fieldGmail");
const fieldDob = document.getElementById("fieldDob");
const fieldCourse = document.getElementById("fieldCourse");
const fieldFees = document.getElementById("fieldFees");
const fieldPaid = document.getElementById("fieldPaid");
const fieldDue = document.getElementById("fieldDue");

const formError = document.getElementById("formError");
const formReceipt = document.getElementById("formReceipt");
const receiptHeadline = document.getElementById("receiptHeadline");
const receiptIdBadge = document.getElementById("receiptIdBadge");
const receiptSummary = document.getElementById("receiptSummary");
const receiptMsgPreview = document.getElementById("receiptMsgPreview");
const receiptWhatsappBtn = document.getElementById("receiptWhatsappBtn");
const receiptSmsBtn = document.getElementById("receiptSmsBtn");
const receiptGmailBtn = document.getElementById("receiptGmailBtn");
const receiptCopyMsgBtn = document.getElementById("receiptCopyMsgBtn");

const kpiTotalStudents = document.getElementById("kpiTotalStudents");
const kpiTotalFees = document.getElementById("kpiTotalFees");
const kpiTotalPaid = document.getElementById("kpiTotalPaid");
const kpiTotalDue = document.getElementById("kpiTotalDue");

const dbStatusBadge = document.getElementById("dbStatusBadge");
const dbStatusText = document.getElementById("dbStatusText");

const recordsCount = document.getElementById("recordsCount");
const dueFilter = document.getElementById("dueFilter");
const recordsSearch = document.getElementById("recordsSearch");
const recordsTableBody = document.getElementById("recordsTableBody");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const exportExcelBtn = document.getElementById("exportExcelBtn");
const importFileBtn = document.getElementById("importFileBtn");
const importFileInput = document.getElementById("importFileInput");

const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");
const toastEl = document.getElementById("toast");
const signOutBtn = document.getElementById("signOutBtn");

let recordsCache = [];
let editingOriginalId = null;
let latestReceiptMessage = "";

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, 3000);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setDbStatus(ok, text) {
  dbStatusBadge.classList.remove("db-checking", "db-online", "db-offline");
  dbStatusBadge.classList.add(ok ? "db-online" : "db-offline");
  dbStatusText.textContent = text;
}

function generateNextId() {
  let maxNum = 100;
  for (const rec of recordsCache) {
    const match = String(rec.id).match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `AIM-${maxNum + 1}`;
}

function formatMoney(num) {
  const value = Number(num) || 0;
  const display = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return `${display}/-`;
}

function normalizePhones(rawPhone) {
  const rawTrimmed = String(rawPhone).trim();
  const digits = rawTrimmed.replace(/\D/g, "");
  const localTen = digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  const whatsappDigits = localTen.length === 10 ? `91${localTen}` : localTen;
  const smsNumber = rawTrimmed.startsWith("+")
    ? `+${digits}`
    : localTen.length === 10
      ? localTen
      : digits;
  return { digits, whatsappDigits, smsNumber };
}

function isAppleDevice() {
  return /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent) && !window.MSStream;
}

async function copyTextQuietly(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function buildDataMessage(entry) {
  return [
    "*AIM COMPUTERS*",
    `ID: ${entry.id}`,
    `Name: ${entry.name}`,
    `Course: ${entry.course}`,
    `Fee: ${formatMoney(entry.fees)}`,
    `Paid: ${formatMoney(entry.paid)}`,
    `Due: ${formatMoney(entry.due)}`
  ].join("\n");
}

function buildWhatsappUrl(entry) {
  const { whatsappDigits } = normalizePhones(entry.phone);
  return `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(buildDataMessage(entry))}`;
}

function buildSmsUrl(entry) {
  const { smsNumber } = normalizePhones(entry.phone);
  const separator = isAppleDevice() ? ";?&" : "?";
  return `sms:${smsNumber}${separator}body=${encodeURIComponent(buildDataMessage(entry))}`;
}

function buildGmailUrl(entry) {
  const subject = encodeURIComponent(`AIM COMPUTERS Student Details - ${entry.name} (${entry.id})`);
  const body = encodeURIComponent(buildDataMessage(entry));
  const toParam = entry.gmail ? `&to=${encodeURIComponent(entry.gmail)}` : "";
  return `https://mail.google.com/mail/?view=cm&fs=1${toParam}&su=${subject}&body=${body}`;
}

function updateDueAuto() {
  const fees = parseFloat(fieldFees.value);
  const paid = parseFloat(fieldPaid.value);
  if (Number.isNaN(fees) && Number.isNaN(paid)) {
    fieldDue.value = "";
    return;
  }
  const safeFees = Number.isNaN(fees) ? 0 : fees;
  const safePaid = Number.isNaN(paid) ? 0 : paid;
  const due = Math.max(0, safeFees - safePaid);
  fieldDue.value = Number.isInteger(due) ? String(due) : due.toFixed(2);
}

function updateKpis(records) {
  let totalFees = 0;
  let totalPaid = 0;
  let totalDue = 0;
  for (const item of records) {
    totalFees += Number(item.fees) || 0;
    totalPaid += Number(item.paid) || 0;
    totalDue += Number(item.due) || 0;
  }
  kpiTotalStudents.textContent = String(records.length);
  kpiTotalFees.textContent = formatMoney(totalFees);
  kpiTotalPaid.textContent = formatMoney(totalPaid);
  kpiTotalDue.textContent = formatMoney(totalDue);
}

function renderRecords() {
  updateKpis(recordsCache);

  const q = recordsSearch.value.trim().toLowerCase();
  const statusFilter = dueFilter.value;

  const filtered = recordsCache.filter((item) => {
    const dueVal = Number(item.due) || 0;
    if (statusFilter === "due" && dueVal <= 0) return false;
    if (statusFilter === "paid" && dueVal > 0) return false;
    if (!q) return true;
    return [item.id, item.name, item.address, item.phone, item.gmail || "", item.dob, item.course]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  recordsCount.textContent = String(recordsCache.length);

  if (filtered.length === 0) {
    recordsTableBody.innerHTML = `
      <tr>
        <td colspan="12" class="empty-row">
          ${recordsCache.length === 0 ? "No student records yet. Add your first student above." : "No matching records found."}
        </td>
      </tr>
    `;
    return;
  }

  recordsTableBody.innerHTML = filtered
    .map((item) => {
      const waUrl = buildWhatsappUrl(item);
      const smsUrl = buildSmsUrl(item);
      const gmailUrl = buildGmailUrl(item);
      const dueAmount = Number(item.due) || 0;
      const duePillClass = dueAmount > 0 ? "due-pill due-pill-pending" : "due-pill due-pill-clear";

      return `
      <tr>
        <td><strong>${escapeHtml(item.id)}</strong></td>
        <td>${escapeHtml(item.name)}</td>
        <td class="address-cell" title="${escapeHtml(item.address)}">${escapeHtml(item.address)}</td>
        <td>${escapeHtml(item.phone)}</td>
        <td>${escapeHtml(item.gmail || "-")}</td>
        <td>${escapeHtml(item.dob)}</td>
        <td>${escapeHtml(item.course)}</td>
        <td>${escapeHtml(formatMoney(item.fees))}</td>
        <td>${escapeHtml(formatMoney(item.paid))}</td>
        <td><span class="${duePillClass}">${escapeHtml(formatMoney(dueAmount))}</span></td>
        <td>
          <div class="row-actions">
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="row-action-link row-wa-link">WhatsApp</a>
            <a href="${escapeHtml(smsUrl)}" class="row-action-link row-sms-link" data-id="${escapeHtml(item.id)}">SMS</a>
            <a href="${escapeHtml(gmailUrl)}" target="_blank" rel="noopener noreferrer" class="row-action-link row-gmail-link">Gmail</a>
          </div>
        </td>
        <td>
          <div class="row-actions">
            <button type="button" class="row-edit-btn" data-id="${escapeHtml(item.id)}">Edit</button>
            <button type="button" class="row-delete-btn" data-id="${escapeHtml(item.id)}">Delete</button>
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && data.auth_required) {
    window.location.replace("/?login=1&error=" + encodeURIComponent("Your session has expired. Please log in again."));
    throw new Error(data.error || "Authentication required.");
  }
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

async function fetchHealthAndStudents() {
  try {
    const health = await apiRequest("/api/health");
    setDbStatus(Boolean(health.ok), health.message || "Connected to MySQL");
  } catch (err) {
    setDbStatus(false, "MySQL server unreachable — check MySQL and server.py");
  }

  try {
    const data = await apiRequest("/api/students");
    recordsCache = Array.isArray(data.students) ? data.students : [];
    refreshLookupSuggestions();
    renderRecords();
    if (!editingOriginalId) {
      fieldId.value = generateNextId();
    }
  } catch (err) {
    recordsTableBody.innerHTML = `
      <tr>
        <td colspan="12" class="empty-row">${escapeHtml(err.message)}</td>
      </tr>
    `;
  }
}

function refreshLookupSuggestions() {
  const options = [];
  for (const item of recordsCache) {
    options.push(`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} (${escapeHtml(item.course)})</option>`);
    options.push(`<option value="${escapeHtml(item.name)}">${escapeHtml(item.id)} • ${escapeHtml(item.course)}</option>`);
  }
  studentLookupList.innerHTML = options.join("");
}

async function findAndLoadStudent() {
  const raw = lookupQuery.value.trim();
  if (!raw) {
    showToast("Enter a Student ID or Name to load.");
    lookupQuery.focus();
    return;
  }

  try {
    const data = await apiRequest(`/api/students?q=${encodeURIComponent(raw)}`);
    const matches = Array.isArray(data.students) ? data.students : [];
    if (matches.length === 0) {
      lookupMatches.classList.add("hidden");
      lookupMatches.innerHTML = "";
      showToast(`No student found matching "${raw}".`);
      return;
    }

    const lower = raw.toLowerCase();
    const exactId = matches.find((m) => m.id.toLowerCase() === lower);
    if (exactId) {
      enterEditMode(exactId);
      showToast(`Retrieved ${exactId.id} (${exactId.name}) — ready to send or update.`);
      return;
    }

    const exactNames = matches.filter((m) => m.name.toLowerCase() === lower);
    if (exactNames.length === 1) {
      enterEditMode(exactNames[0]);
      showToast(`Retrieved ${exactNames[0].id} (${exactNames[0].name}) — ready to send or update.`);
      return;
    }

    if (matches.length === 1) {
      enterEditMode(matches[0]);
      showToast(`Retrieved ${matches[0].id} (${matches[0].name}) — ready to send or update.`);
      return;
    }

    const choices = exactNames.length > 1 ? exactNames : matches;
    lookupMatches.innerHTML =
      `<span style="font-size:0.82rem;font-weight:700;color:var(--navy);">Multiple matches — select one to retrieve:</span>` +
      choices
        .map(
          (m) =>
            `<button type="button" class="lookup-match-btn" data-id="${escapeHtml(m.id)}">${escapeHtml(m.id)} — ${escapeHtml(m.name)} (${escapeHtml(m.course)})</button>`
        )
        .join("");
    lookupMatches.classList.remove("hidden");
  } catch (err) {
    showToast(err.message);
  }
}

function exitEditMode() {
  editingOriginalId = null;
  formHeading.textContent = "Add New Student Record";
  submitBtn.textContent = "Save Student Record";
  editModeBanner.classList.add("hidden");
  editModeIdLabel.textContent = "";
}

function enterEditMode(record) {
  editingOriginalId = record.id;
  fieldId.value = record.id;
  fieldName.value = record.name;
  fieldAddress.value = record.address;
  fieldPhone.value = record.phone;
  fieldGmail.value = record.gmail || "";
  fieldDob.value = record.dob;
  fieldCourse.value = record.course;
  fieldFees.value = record.fees;
  fieldPaid.value = record.paid;
  fieldDue.value = record.due;

  formHeading.textContent = `Update or Message Student (${record.id})`;
  submitBtn.textContent = "Update Record";
  editModeIdLabel.textContent = record.id;
  editModeBanner.classList.remove("hidden");
  lookupMatches.classList.add("hidden");
  lookupMatches.innerHTML = "";
  formError.classList.add("hidden");

  showReceipt(record, "retrieved");
  formReceipt.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function readAndValidateForm() {
  const id = fieldId.value.trim();
  const name = fieldName.value.trim();
  const address = fieldAddress.value.trim();
  const phone = fieldPhone.value.trim();
  const gmail = fieldGmail.value.trim();
  const dob = fieldDob.value;
  const course = fieldCourse.value;
  const feesNum = parseFloat(fieldFees.value);
  const paidNum = parseFloat(fieldPaid.value);
  const dueNum = fieldDue.value === "" ? Math.max(0, feesNum - paidNum) : parseFloat(fieldDue.value);

  if (!id || !name || !address || !phone || !gmail || !dob || !course || Number.isNaN(feesNum) || Number.isNaN(paidNum) || Number.isNaN(dueNum)) {
    formError.textContent = "Please fill in all fields: ID, Name, Address, Phone Number, Gmail, Date of Birth, Course, Fees, Paid, and Due.";
    formError.classList.remove("hidden");
    return null;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) {
    formError.textContent = "Please enter a valid Gmail address.";
    formError.classList.remove("hidden");
    return null;
  }

  const { digits } = normalizePhones(phone);
  if (digits.length < 10) {
    formError.textContent = "Please enter a valid 10-digit mobile number for WhatsApp / SMS.";
    formError.classList.remove("hidden");
    return null;
  }

  if (feesNum < 0 || paidNum < 0 || dueNum < 0) {
    formError.textContent = "Fees, Paid, and Due amounts cannot be negative.";
    formError.classList.remove("hidden");
    return null;
  }

  formError.classList.add("hidden");
  return {
    id,
    name,
    address,
    phone,
    gmail,
    dob,
    course,
    fees: feesNum,
    paid: paidNum,
    due: dueNum
  };
}

function getSelectedForwardMethod() {
  const checked = document.querySelector('input[name="forwardMethod"]:checked');
  return checked ? checked.value : "none";
}

function showReceipt(entry, mode) {
  const messageText = buildDataMessage(entry);
  latestReceiptMessage = messageText;
  receiptMsgPreview.textContent = messageText;

  if (mode === "retrieved") {
    receiptHeadline.textContent = "Retrieved Student Data — Ready to Send via WhatsApp, SMS, or Email";
  } else if (mode === true || mode === "updated") {
    receiptHeadline.textContent = "Student Record Updated in MySQL";
  } else {
    receiptHeadline.textContent = "Student Record Saved to MySQL";
  }
  receiptIdBadge.textContent = entry.id;
  receiptWhatsappBtn.href = buildWhatsappUrl(entry);
  receiptSmsBtn.href = buildSmsUrl(entry);
  receiptGmailBtn.href = buildGmailUrl(entry);

  receiptSummary.innerHTML = `
    <div><strong>ID:</strong> ${escapeHtml(entry.id)}</div>
    <div><strong>Name:</strong> ${escapeHtml(entry.name)}</div>
    <div><strong>Phone:</strong> ${escapeHtml(entry.phone)}</div>
    <div><strong>Gmail:</strong> ${escapeHtml(entry.gmail || "-")}</div>
    <div><strong>DOB:</strong> ${escapeHtml(entry.dob)}</div>
    <div><strong>Course:</strong> ${escapeHtml(entry.course)}</div>
    <div><strong>Address:</strong> ${escapeHtml(entry.address)}</div>
    <div><strong>Fees:</strong> ${escapeHtml(formatMoney(entry.fees))}</div>
    <div><strong>Paid:</strong> ${escapeHtml(formatMoney(entry.paid))}</div>
    <div><strong>Due:</strong> ${escapeHtml(formatMoney(entry.due))}</div>
  `;
  formReceipt.classList.remove("hidden");
}

function triggerForward(entry, method, isUpdate) {
  if (method === "whatsapp") {
    showToast(`Opening WhatsApp for ${entry.name} (${entry.phone})...`);
    window.open(buildWhatsappUrl(entry), "_blank", "noopener,noreferrer");
  } else if (method === "sms") {
    copyTextQuietly(buildDataMessage(entry)).then((copied) => {
      showToast(
        copied
          ? `Opening SMS to ${entry.phone} (message copied — paste if box is blank)`
          : `Opening SMS to ${entry.phone}...`
      );
    });
    window.location.href = buildSmsUrl(entry);
  } else if (method === "gmail") {
    showToast(`Opening Gmail for ${entry.name}...`);
    window.open(buildGmailUrl(entry), "_blank", "noopener,noreferrer");
  } else {
    showToast(isUpdate ? `Updated ${entry.name} (${entry.id}) in MySQL` : `Saved ${entry.name} (${entry.id}) to MySQL`);
  }
}

function syncLiveReceiptInEditMode() {
  if (!editingOriginalId) return;
  const feesNum = parseFloat(fieldFees.value);
  const paidNum = parseFloat(fieldPaid.value);
  const dueNum = parseFloat(fieldDue.value);
  const draft = {
    id: fieldId.value.trim() || editingOriginalId,
    name: fieldName.value.trim(),
    address: fieldAddress.value.trim(),
    phone: fieldPhone.value.trim(),
    gmail: fieldGmail.value.trim(),
    dob: fieldDob.value,
    course: fieldCourse.value,
    fees: Number.isNaN(feesNum) ? 0 : feesNum,
    paid: Number.isNaN(paidNum) ? 0 : paidNum,
    due: Number.isNaN(dueNum) ? 0 : dueNum
  };
  showReceipt(draft, "retrieved");
}

fieldFees.addEventListener("input", () => {
  updateDueAuto();
  syncLiveReceiptInEditMode();
});
fieldPaid.addEventListener("input", () => {
  updateDueAuto();
  syncLiveReceiptInEditMode();
});
[fieldId, fieldName, fieldPhone, fieldGmail, fieldCourse, fieldDue].forEach((el) => {
  el.addEventListener("input", syncLiveReceiptInEditMode);
  el.addEventListener("change", syncLiveReceiptInEditMode);
});

generateIdBtn.addEventListener("click", () => {
  fieldId.value = generateNextId();
});

async function deleteStudentById(rawId, sourceInput) {
  const id = String(rawId || "").trim();
  if (!id) {
    formError.textContent = "Please enter a Student ID to delete (e.g. AIM-101).";
    formError.classList.remove("hidden");
    showToast("Enter a Student ID to delete.");
    if (sourceInput) sourceInput.focus();
    return;
  }

  formError.classList.add("hidden");
  try {
    const res = await apiRequest(`/api/students/${encodeURIComponent(id)}`, { method: "DELETE" });
    const deletedId = res.deleted || id;
    if (editingOriginalId && editingOriginalId.toLowerCase() === deletedId.toLowerCase()) {
      form.reset();
      exitEditMode();
    }
    if (sourceInput === lookupQuery) {
      lookupQuery.value = "";
    }
    lookupMatches.classList.add("hidden");
    lookupMatches.innerHTML = "";
    await fetchHealthAndStudents();
    showToast(`Deleted ${deletedId} from MySQL`);
  } catch (err) {
    formError.textContent = err.message;
    formError.classList.remove("hidden");
    showToast(err.message);
  }
}

lookupLoadBtn.addEventListener("click", findAndLoadStudent);
lookupDeleteBtn.addEventListener("click", () => deleteStudentById(lookupQuery.value, lookupQuery));
formDeleteByIdBtn.addEventListener("click", () => deleteStudentById(fieldId.value, fieldId));

lookupQuery.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    findAndLoadStudent();
  }
});

lookupMatches.addEventListener("click", (event) => {
  const btn = event.target.closest(".lookup-match-btn");
  if (!btn) return;
  const rec = recordsCache.find((item) => item.id === btn.dataset.id);
  if (rec) {
    enterEditMode(rec);
    showToast(`Retrieved ${rec.id} (${rec.name}) — ready to send or update.`);
  }
});

cancelEditBtn.addEventListener("click", () => {
  form.reset();
  exitEditMode();
  formReceipt.classList.add("hidden");
  fieldId.value = generateNextId();
  showToast("Edit cancelled.");
});

resetBtn.addEventListener("click", () => {
  setTimeout(() => {
    exitEditMode();
    formError.classList.add("hidden");
    fieldId.value = generateNextId();
  }, 0);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = readAndValidateForm();
  if (!payload) return;

  const forwardMethod = getSelectedForwardMethod();
  const isUpdate = Boolean(editingOriginalId);
  const previousLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = isUpdate ? "Updating..." : "Saving...";

  try {
    const res = isUpdate
      ? await apiRequest(`/api/students/${encodeURIComponent(editingOriginalId)}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        })
      : await apiRequest("/api/students", {
          method: "POST",
          body: JSON.stringify(payload)
        });

    const saved = res.student;
    await fetchHealthAndStudents();
    showReceipt(saved, isUpdate);

    form.reset();
    exitEditMode();
    fieldId.value = generateNextId();

    const radioToRestore = document.querySelector(`input[name="forwardMethod"][value="${forwardMethod}"]`);
    if (radioToRestore) {
      radioToRestore.checked = true;
    }

    triggerForward(saved, forwardMethod, isUpdate);
  } catch (err) {
    formError.textContent = err.message;
    formError.classList.remove("hidden");
  } finally {
    submitBtn.disabled = false;
    if (submitBtn.textContent === "Saving..." || submitBtn.textContent === "Updating...") {
      submitBtn.textContent = previousLabel;
    }
  }
});

receiptCopyMsgBtn.addEventListener("click", async () => {
  if (!latestReceiptMessage) return;
  const copied = await copyTextQuietly(latestReceiptMessage);
  showToast(copied ? "Student message copied!" : "Select and copy the message preview below.");
});

receiptSmsBtn.addEventListener("click", () => {
  if (!latestReceiptMessage) return;
  copyTextQuietly(latestReceiptMessage).then((copied) => {
    if (copied) {
      showToast("Opening SMS (message copied — paste if box is blank)");
    }
  });
});

recordsSearch.addEventListener("input", renderRecords);
dueFilter.addEventListener("change", renderRecords);

recordsTableBody.addEventListener("click", async (event) => {
  const smsLink = event.target.closest(".row-sms-link");
  if (smsLink) {
    const rec = recordsCache.find((item) => item.id === smsLink.dataset.id);
    if (rec) {
      copyTextQuietly(buildDataMessage(rec)).then((copied) => {
        if (copied) {
          showToast("Opening SMS (message copied — paste if box is blank)");
        }
      });
    }
    return;
  }

  const editBtn = event.target.closest(".row-edit-btn");
  if (editBtn) {
    const rec = recordsCache.find((item) => item.id === editBtn.dataset.id);
    if (rec) enterEditMode(rec);
    return;
  }

  const deleteBtn = event.target.closest(".row-delete-btn");
  if (deleteBtn) {
    await deleteStudentById(deleteBtn.dataset.id, null);
  }
});

exportCsvBtn.addEventListener("click", () => {
  if (recordsCache.length === 0) {
    showToast("No records to export yet.");
    return;
  }

  const headers = ["ID", "Name", "Address", "Phone Number", "Gmail", "Date of Birth", "Course", "Fees", "Paid", "Due"];
  const rows = recordsCache.map((item) =>
    [item.id, item.name, item.address, item.phone, item.gmail || "", item.dob, item.course, item.fees, item.paid, item.due]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "aim-computers-students-mysql.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Exported student records CSV.");
});

if (exportExcelBtn) {
  exportExcelBtn.addEventListener("click", () => {
    if (recordsCache.length === 0) {
      showToast("No records to export yet.");
      return;
    }
    window.location.href = "/api/students/export/excel";
    showToast("Downloading student records Excel (.xlsx)...");
  });
}

if (importFileBtn && importFileInput) {
  importFileBtn.addEventListener("click", () => {
    importFileInput.value = "";
    importFileInput.click();
  });

  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file) return;

    const prevLabel = importFileBtn.textContent;
    importFileBtn.disabled = true;
    importFileBtn.textContent = "Importing...";

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/students/import", {
        method: "POST",
        credentials: "same-origin",
        body: formData
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 && data.auth_required) {
        window.location.replace("/?login=1&error=" + encodeURIComponent("Your session has expired. Please log in again."));
        return;
      }
      if (!response.ok || !data.ok) {
        showToast(data.error || "Import failed. Check your CSV/Excel columns.");
        formError.textContent = data.error || "Import failed. Check your CSV/Excel columns.";
        formError.classList.remove("hidden");
        return;
      }
      formError.classList.add("hidden");
      await fetchHealthAndStudents();
      showToast(data.message || "Imported student records into MySQL!");
    } catch {
      showToast("Unable to upload file for import.");
    } finally {
      importFileBtn.disabled = false;
      importFileBtn.textContent = prevLabel;
      importFileInput.value = "";
    }
  });
}

document.querySelectorAll(".copy-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const value = btn.dataset.copy;
    const copied = await copyTextQuietly(value);
    showToast(copied ? `Copied: ${value}` : `Contact: ${value}`);
  });
});

menuToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

navMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

if (signOutBtn) {
  signOutBtn.addEventListener("click", async () => {
    signOutBtn.disabled = true;
    signOutBtn.textContent = "Logging out...";
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin"
      });
    } finally {
      window.location.replace("/");
    }
  });
}

const mobileSignOutBtn = document.getElementById("mobileSignOutBtn");
if (mobileSignOutBtn && signOutBtn) {
  mobileSignOutBtn.addEventListener("click", () => signOutBtn.click());
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

window.addEventListener("pageshow", async (event) => {
  if (event.persisted) {
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!res.ok) {
        window.location.replace("/?login=1&error=" + encodeURIComponent("Please log in again to access the Student CRUD Portal."));
      }
    } catch {
      window.location.replace("/?login=1");
    }
  }
});

document.getElementById("currentYear").textContent = new Date().getFullYear();
fetchHealthAndStudents();


// --- Faculty Management CRUD & CSV/Excel Import/Export ---
const facultyForm = document.getElementById("facultyCrudForm");
if (facultyForm) {
  const facultyFormHeading = document.getElementById("facultyFormHeading");
  const facultySubmitBtn = document.getElementById("facultySubmitBtn");
  const facultyResetBtn = document.getElementById("facultyResetBtn");
  const facultyDeleteByIdBtn = document.getElementById("facultyDeleteByIdBtn");
  const facultyEditBanner = document.getElementById("facultyEditBanner");
  const facultyEditIdLabel = document.getElementById("facultyEditIdLabel");
  const facultyCancelEditBtn = document.getElementById("facultyCancelEditBtn");
  const facGenerateIdBtn = document.getElementById("facGenerateIdBtn");
  const facultyFormError = document.getElementById("facultyFormError");

  const facultyLookupQuery = document.getElementById("facultyLookupQuery");
  const facultyLookupList = document.getElementById("facultyLookupList");
  const facultyLookupLoadBtn = document.getElementById("facultyLookupLoadBtn");
  const facultyLookupDeleteBtn = document.getElementById("facultyLookupDeleteBtn");
  const facultyLookupMatches = document.getElementById("facultyLookupMatches");

  const facId = document.getElementById("facId");
  const facName = document.getElementById("facName");
  const facPhone = document.getElementById("facPhone");
  const facQualification = document.getElementById("facQualification");
  const facSubject = document.getElementById("facSubject");
  const facAddress = document.getElementById("facAddress");
  const facSalary = document.getElementById("facSalary");
  const facDoj = document.getElementById("facDoj");

  const kpiTotalFaculty = document.getElementById("kpiTotalFaculty");
  const kpiTotalSalary = document.getElementById("kpiTotalSalary");
  const facultyCount = document.getElementById("facultyCount");
  const facultySubjectFilter = document.getElementById("facultySubjectFilter");
  const facultySearch = document.getElementById("facultySearch");
  const facultyTableBody = document.getElementById("facultyTableBody");
  const exportFacultyCsvBtn = document.getElementById("exportFacultyCsvBtn");
  const exportFacultyExcelBtn = document.getElementById("exportFacultyExcelBtn");
  const importFacultyBtn = document.getElementById("importFacultyBtn");
  const importFacultyInput = document.getElementById("importFacultyInput");

  const facultyFormReceipt = document.getElementById("facultyFormReceipt");
  const facultyReceiptHeadline = document.getElementById("facultyReceiptHeadline");
  const facultyReceiptIdBadge = document.getElementById("facultyReceiptIdBadge");
  const facultyReceiptSummary = document.getElementById("facultyReceiptSummary");
  const facultyReceiptMsgPreview = document.getElementById("facultyReceiptMsgPreview");
  const facultyReceiptWhatsappBtn = document.getElementById("facultyReceiptWhatsappBtn");
  const facultyReceiptSmsBtn = document.getElementById("facultyReceiptSmsBtn");
  const facultyReceiptGmailBtn = document.getElementById("facultyReceiptGmailBtn");
  const facultyReceiptCopyMsgBtn = document.getElementById("facultyReceiptCopyMsgBtn");

  let facultyCache = [];
  let editingFacultyId = null;
  let latestFacultyReceiptMessage = "";

  function buildFacultyMessage(entry) {
    return [
      "*AIM COMPUTERS - FACULTY*",
      `ID: ${entry.id}`,
      `Name: ${entry.name}`,
      `Qualification: ${entry.qualification}`,
      `Subject: ${entry.subject}`,
      `Salary: ${formatMoney(entry.salary)}`,
      `Date of Joining: ${entry.doj}`
    ].join("\n");
  }

  function buildFacultyWhatsappUrl(entry) {
    const { whatsappDigits } = normalizePhones(entry.phone);
    return `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(buildFacultyMessage(entry))}`;
  }

  function buildFacultySmsUrl(entry) {
    const { smsNumber } = normalizePhones(entry.phone);
    const separator = isAppleDevice() ? ";?&" : "?";
    return `sms:${smsNumber}${separator}body=${encodeURIComponent(buildFacultyMessage(entry))}`;
  }

  function buildFacultyGmailUrl(entry) {
    const subject = encodeURIComponent(`AIM COMPUTERS Faculty Details - ${entry.name} (${entry.id})`);
    const body = encodeURIComponent(buildFacultyMessage(entry));
    return `https://mail.google.com/mail/?view=cm&fs=1&su=${subject}&body=${body}`;
  }

  function getSelectedFacultyForwardMethod() {
    const checked = document.querySelector('input[name="facultyForwardMethod"]:checked');
    return checked ? checked.value : "none";
  }

  function showFacultyReceipt(entry, mode) {
    if (!facultyFormReceipt) return;
    const messageText = buildFacultyMessage(entry);
    latestFacultyReceiptMessage = messageText;
    facultyReceiptMsgPreview.textContent = messageText;

    if (mode === "retrieved") {
      facultyReceiptHeadline.textContent = "Retrieved Faculty Data — Ready to Send via WhatsApp, SMS, or Email";
    } else if (mode === true || mode === "updated") {
      facultyReceiptHeadline.textContent = "Faculty Record Updated in MySQL";
    } else {
      facultyReceiptHeadline.textContent = "Faculty Record Saved to MySQL";
    }
    facultyReceiptIdBadge.textContent = entry.id;
    facultyReceiptWhatsappBtn.href = buildFacultyWhatsappUrl(entry);
    facultyReceiptSmsBtn.href = buildFacultySmsUrl(entry);
    facultyReceiptGmailBtn.href = buildFacultyGmailUrl(entry);

    facultyReceiptSummary.innerHTML = `
      <div><strong>ID:</strong> ${escapeHtml(entry.id)}</div>
      <div><strong>Name:</strong> ${escapeHtml(entry.name)}</div>
      <div><strong>Phone:</strong> ${escapeHtml(entry.phone)}</div>
      <div><strong>Qualification:</strong> ${escapeHtml(entry.qualification)}</div>
      <div><strong>Subject:</strong> ${escapeHtml(entry.subject)}</div>
      <div><strong>Address:</strong> ${escapeHtml(entry.address)}</div>
      <div><strong>Salary:</strong> ${escapeHtml(formatMoney(entry.salary))}</div>
      <div><strong>Date of Joining:</strong> ${escapeHtml(entry.doj)}</div>
    `;
    facultyFormReceipt.classList.remove("hidden");
  }

  function triggerFacultyForward(entry, method, isUpdate) {
    if (method === "whatsapp") {
      showToast(`Opening WhatsApp for ${entry.name} (${entry.phone})...`);
      window.open(buildFacultyWhatsappUrl(entry), "_blank", "noopener,noreferrer");
    } else if (method === "sms") {
      copyTextQuietly(buildFacultyMessage(entry)).then((copied) => {
        showToast(
          copied
            ? `Opening SMS to ${entry.phone} (message copied — paste if box is blank)`
            : `Opening SMS to ${entry.phone}...`
        );
      });
      window.location.href = buildFacultySmsUrl(entry);
    } else if (method === "gmail") {
      showToast(`Opening Gmail for ${entry.name}...`);
      window.open(buildFacultyGmailUrl(entry), "_blank", "noopener,noreferrer");
    } else {
      showToast(isUpdate ? `Updated faculty ${entry.name} (${entry.id}) in MySQL` : `Saved faculty ${entry.name} (${entry.id}) to MySQL`);
    }
  }

  function refreshFacultySubjectFilter() {
    if (!facultySubjectFilter) return;
    const prev = facultySubjectFilter.value || "all";
    const subjects = Array.from(new Set(facultyCache.map((f) => f.subject).filter(Boolean))).sort();
    facultySubjectFilter.innerHTML =
      `<option value="all">All Subjects</option>` +
      subjects.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
    facultySubjectFilter.value = subjects.includes(prev) ? prev : "all";
  }

  function generateNextFacultyId() {
    let maxNum = 100;
    for (const rec of facultyCache) {
      const m = String(rec.id).match(/(\d+)$/);
      if (m) {
        const n = Number(m[1]);
        if (n > maxNum) maxNum = n;
      }
    }
    return `FAC-${maxNum + 1}`;
  }

  function renderFaculty() {
    let totalSalary = 0;
    for (const item of facultyCache) {
      totalSalary += Number(item.salary) || 0;
    }
    kpiTotalFaculty.textContent = String(facultyCache.length);
    kpiTotalSalary.textContent = formatMoney(totalSalary);
    facultyCount.textContent = String(facultyCache.length);

    const q = facultySearch.value.trim().toLowerCase();
    const subjectVal = facultySubjectFilter ? facultySubjectFilter.value : "all";
    const filtered = facultyCache.filter((item) => {
      if (subjectVal !== "all" && item.subject !== subjectVal) return false;
      if (!q) return true;
      return [item.id, item.name, item.phone, item.qualification, item.subject, item.address, item.doj]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    if (filtered.length === 0) {
      facultyTableBody.innerHTML = `
        <tr>
          <td colspan="10" class="empty-row">
            ${facultyCache.length === 0 ? "No faculty records yet. Add your first faculty member above." : "No matching faculty records found."}
          </td>
        </tr>
      `;
      return;
    }

    facultyTableBody.innerHTML = filtered
      .map((item) => {
        const waUrl = buildFacultyWhatsappUrl(item);
        const smsUrl = buildFacultySmsUrl(item);
        const gmailUrl = buildFacultyGmailUrl(item);
        return `
        <tr>
          <td><strong>${escapeHtml(item.id)}</strong></td>
          <td>${escapeHtml(item.name)}</td>
          <td>${escapeHtml(item.phone)}</td>
          <td>${escapeHtml(item.qualification)}</td>
          <td>${escapeHtml(item.subject)}</td>
          <td class="address-cell" title="${escapeHtml(item.address)}">${escapeHtml(item.address)}</td>
          <td>${escapeHtml(formatMoney(item.salary))}</td>
          <td>${escapeHtml(item.doj)}</td>
          <td>
            <div class="row-actions">
              <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="row-action-link row-wa-link">WhatsApp</a>
              <a href="${escapeHtml(smsUrl)}" class="row-action-link row-sms-link fac-row-sms-link" data-id="${escapeHtml(item.id)}">SMS</a>
              <a href="${escapeHtml(gmailUrl)}" target="_blank" rel="noopener noreferrer" class="row-action-link row-gmail-link">Gmail</a>
            </div>
          </td>
          <td>
            <div class="row-actions">
              <button type="button" class="row-edit-btn fac-edit-btn" data-id="${escapeHtml(item.id)}">Edit</button>
              <button type="button" class="row-delete-btn fac-delete-btn" data-id="${escapeHtml(item.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
      })
      .join("");
  }

  function refreshFacultyLookupSuggestions() {
    if (!facultyLookupList) return;
    const opts = [];
    for (const item of facultyCache) {
      opts.push(`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} (${escapeHtml(item.subject)})</option>`);
      opts.push(`<option value="${escapeHtml(item.name)}">${escapeHtml(item.id)} • ${escapeHtml(item.subject)}</option>`);
    }
    facultyLookupList.innerHTML = opts.join("");
  }

  async function findAndLoadFaculty() {
    const raw = (facultyLookupQuery.value || "").trim();
    if (!raw) {
      showToast("Enter a Faculty ID or Name to fetch.");
      facultyLookupQuery.focus();
      return;
    }
    try {
      const data = await apiRequest(`/api/faculty?q=${encodeURIComponent(raw)}`);
      const matches = Array.isArray(data.faculty) ? data.faculty : [];
      if (matches.length === 0) {
        facultyLookupMatches.classList.add("hidden");
        facultyLookupMatches.innerHTML = "";
        showToast(`No faculty found matching "${raw}".`);
        return;
      }
      const lower = raw.toLowerCase();
      const exactId = matches.find((m) => m.id.toLowerCase() === lower);
      if (exactId) {
        enterFacultyEdit(exactId);
        showToast(`Fetched ${exactId.id} (${exactId.name}) — ready to update or delete.`);
        return;
      }
      if (matches.length === 1) {
        enterFacultyEdit(matches[0]);
        showToast(`Fetched ${matches[0].id} (${matches[0].name}) — ready to update or delete.`);
        return;
      }
      facultyLookupMatches.innerHTML =
        `<span style="font-size:0.82rem;font-weight:700;color:var(--navy);">Multiple matches — select one to load:</span>` +
        matches
          .map(
            (m) =>
              `<button type="button" class="lookup-match-btn fac-lookup-match-btn" data-id="${escapeHtml(m.id)}">${escapeHtml(m.id)} — ${escapeHtml(m.name)} (${escapeHtml(m.subject)})</button>`
          )
          .join("");
      facultyLookupMatches.classList.remove("hidden");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function fetchFaculty() {
    try {
      const data = await apiRequest("/api/faculty");
      facultyCache = Array.isArray(data.faculty) ? data.faculty : [];
      refreshFacultyLookupSuggestions();
      refreshFacultySubjectFilter();
      renderFaculty();
      if (!editingFacultyId) {
        facId.value = generateNextFacultyId();
      }
    } catch (err) {
      facultyTableBody.innerHTML = `<tr><td colspan="10" class="empty-row">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function exitFacultyEdit() {
    editingFacultyId = null;
    facultyFormHeading.textContent = "Add New Faculty Record";
    facultySubmitBtn.textContent = "Save Faculty Record";
    facultyEditBanner.classList.add("hidden");
    facultyEditIdLabel.textContent = "";
  }

  function enterFacultyEdit(rec) {
    editingFacultyId = rec.id;
    facId.value = rec.id;
    facName.value = rec.name;
    facPhone.value = rec.phone;
    facQualification.value = rec.qualification;
    facSubject.value = rec.subject;
    facAddress.value = rec.address;
    facSalary.value = rec.salary;
    facDoj.value = rec.doj;

    facultyFormHeading.textContent = `Update or Message Faculty (${rec.id})`;
    facultySubmitBtn.textContent = "Update Faculty";
    facultyEditIdLabel.textContent = rec.id;
    facultyEditBanner.classList.remove("hidden");
    facultyFormError.classList.add("hidden");
    showFacultyReceipt(rec, "retrieved");
    facultyFormReceipt.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  facultyCancelEditBtn.addEventListener("click", () => {
    facultyForm.reset();
    exitFacultyEdit();
    if (facultyFormReceipt) facultyFormReceipt.classList.add("hidden");
    facId.value = generateNextFacultyId();
    showToast("Faculty edit cancelled.");
  });

  facultyResetBtn.addEventListener("click", () => {
    setTimeout(() => {
      exitFacultyEdit();
      facultyFormError.classList.add("hidden");
      facId.value = generateNextFacultyId();
    }, 0);
  });

  async function deleteFacultyById(rawId) {
    const id = String(rawId || "").trim();
    if (!id) {
      facultyFormError.textContent = "Enter a Faculty ID to delete (e.g. FAC-101).";
      facultyFormError.classList.remove("hidden");
      return;
    }
    facultyFormError.classList.add("hidden");
    try {
      const res = await apiRequest(`/api/faculty/${encodeURIComponent(id)}`, { method: "DELETE" });
      const deletedId = res.deleted || id;
      if (editingFacultyId && editingFacultyId.toLowerCase() === deletedId.toLowerCase()) {
        facultyForm.reset();
        exitFacultyEdit();
      }
      await fetchFaculty();
      showToast(`Deleted faculty ${deletedId} from MySQL`);
    } catch (err) {
      facultyFormError.textContent = err.message;
      facultyFormError.classList.remove("hidden");
      showToast(err.message);
    }
  }

  facultyDeleteByIdBtn.addEventListener("click", () => deleteFacultyById(facId.value));

  if (facultyLookupLoadBtn) {
    facultyLookupLoadBtn.addEventListener("click", findAndLoadFaculty);
  }
  if (facultyLookupDeleteBtn) {
    facultyLookupDeleteBtn.addEventListener("click", async () => {
      await deleteFacultyById(facultyLookupQuery.value);
      facultyLookupQuery.value = "";
      if (facultyLookupMatches) {
        facultyLookupMatches.classList.add("hidden");
        facultyLookupMatches.innerHTML = "";
      }
    });
  }
  if (facultyLookupQuery) {
    facultyLookupQuery.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        findAndLoadFaculty();
      }
    });
  }
  if (facultyLookupMatches) {
    facultyLookupMatches.addEventListener("click", (event) => {
      const btn = event.target.closest(".fac-lookup-match-btn");
      if (!btn) return;
      const rec = facultyCache.find((i) => i.id === btn.dataset.id);
      if (rec) {
        enterFacultyEdit(rec);
        facultyLookupMatches.classList.add("hidden");
        facultyLookupMatches.innerHTML = "";
        showToast(`Fetched ${rec.id} (${rec.name}) — ready to update.`);
      }
    });
  }

  facultyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    facultyFormError.classList.add("hidden");

    const payload = {
      id: facId.value.trim(),
      name: facName.value.trim(),
      phone: facPhone.value.trim(),
      qualification: facQualification.value.trim(),
      subject: facSubject.value.trim(),
      address: facAddress.value.trim(),
      salary: parseFloat(facSalary.value),
      doj: facDoj.value
    };

    if (!payload.id || !payload.name || !payload.phone || !payload.qualification || !payload.subject || !payload.address || !payload.doj || Number.isNaN(payload.salary)) {
      facultyFormError.textContent = "Please fill in all fields: ID, Name, Phone Number, Qualification, Subject, Address, Salary, and Date of Joining.";
      facultyFormError.classList.remove("hidden");
      return;
    }

    const forwardMethod = getSelectedFacultyForwardMethod();
    const isUpdate = Boolean(editingFacultyId);
    const prev = facultySubmitBtn.textContent;
    facultySubmitBtn.disabled = true;
    facultySubmitBtn.textContent = isUpdate ? "Updating..." : "Saving...";

    try {
      const res = isUpdate
        ? await apiRequest(`/api/faculty/${encodeURIComponent(editingFacultyId)}`, { method: "PUT", body: JSON.stringify(payload) })
        : await apiRequest("/api/faculty", { method: "POST", body: JSON.stringify(payload) });
      const saved = res.faculty;
      await fetchFaculty();
      showFacultyReceipt(saved, isUpdate);

      facultyForm.reset();
      exitFacultyEdit();
      facId.value = generateNextFacultyId();

      const radioToRestore = document.querySelector(`input[name="facultyForwardMethod"][value="${forwardMethod}"]`);
      if (radioToRestore) radioToRestore.checked = true;

      triggerFacultyForward(saved, forwardMethod, isUpdate);
    } catch (err) {
      facultyFormError.textContent = err.message;
      facultyFormError.classList.remove("hidden");
    } finally {
      facultySubmitBtn.disabled = false;
      facultySubmitBtn.textContent = isUpdate ? "Save Faculty Record" : prev;
    }
  });

  facGenerateIdBtn.addEventListener("click", () => {
    facId.value = generateNextFacultyId();
  });

  if (facultyReceiptCopyMsgBtn) {
    facultyReceiptCopyMsgBtn.addEventListener("click", async () => {
      if (!latestFacultyReceiptMessage) return;
      const copied = await copyTextQuietly(latestFacultyReceiptMessage);
      showToast(copied ? "Faculty message copied!" : "Select and copy the message preview below.");
    });
  }
  if (facultyReceiptSmsBtn) {
    facultyReceiptSmsBtn.addEventListener("click", () => {
      if (!latestFacultyReceiptMessage) return;
      copyTextQuietly(latestFacultyReceiptMessage).then((copied) => {
        if (copied) showToast("Opening SMS (message copied — paste if box is blank)");
      });
    });
  }

  facultySearch.addEventListener("input", renderFaculty);
  if (facultySubjectFilter) {
    facultySubjectFilter.addEventListener("change", renderFaculty);
  }

  facultyTableBody.addEventListener("click", async (event) => {
    const smsLink = event.target.closest(".fac-row-sms-link");
    if (smsLink) {
      const rec = facultyCache.find((i) => i.id === smsLink.dataset.id);
      if (rec) {
        copyTextQuietly(buildFacultyMessage(rec)).then((copied) => {
          if (copied) showToast("Opening SMS (message copied — paste if box is blank)");
        });
      }
      return;
    }
    const editBtn = event.target.closest(".fac-edit-btn");
    if (editBtn) {
      const rec = facultyCache.find((i) => i.id === editBtn.dataset.id);
      if (rec) enterFacultyEdit(rec);
      return;
    }
    const delBtn = event.target.closest(".fac-delete-btn");
    if (delBtn) {
      await deleteFacultyById(delBtn.dataset.id);
    }
  });

  exportFacultyCsvBtn.addEventListener("click", () => {
    if (facultyCache.length === 0) {
      showToast("No faculty records to export yet.");
      return;
    }
    const headers = ["ID", "Name", "Phone Number", "Qualification", "Subject", "Address", "Salary", "Date of Joining"];
    const rows = facultyCache.map((i) =>
      [i.id, i.name, i.phone, i.qualification, i.subject, i.address, i.salary, i.doj]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aim-computers-faculty.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Exported faculty CSV.");
  });

  exportFacultyExcelBtn.addEventListener("click", () => {
    if (facultyCache.length === 0) {
      showToast("No faculty records to export yet.");
      return;
    }
    window.location.href = "/api/faculty/export/excel";
    showToast("Downloading faculty Excel (.xlsx)...");
  });

  importFacultyBtn.addEventListener("click", () => {
    importFacultyInput.value = "";
    importFacultyInput.click();
  });

  importFacultyInput.addEventListener("change", async () => {
    const file = importFacultyInput.files && importFacultyInput.files[0];
    if (!file) return;
    const prev = importFacultyBtn.textContent;
    importFacultyBtn.disabled = true;
    importFacultyBtn.textContent = "Importing...";
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/faculty/import", { method: "POST", credentials: "same-origin", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        facultyFormError.textContent = data.error || "Faculty import failed.";
        facultyFormError.classList.remove("hidden");
        showToast(data.error || "Faculty import failed.");
        return;
      }
      facultyFormError.classList.add("hidden");
      await fetchFaculty();
      showToast(data.message || "Faculty records imported!");
    } catch {
      showToast("Unable to upload faculty file.");
    } finally {
      importFacultyBtn.disabled = false;
      importFacultyBtn.textContent = prev;
      importFacultyInput.value = "";
    }
  });

  fetchFaculty();
}
