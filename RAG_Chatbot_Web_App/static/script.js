// ── State ─────────────────────────────────────────────────────────
let currentSessionId = null;
let activePdf = null;       // currently selected PDF
let isLoading = false;

// ── Init ──────────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", async () => {
    await loadSessions();
    await loadPDFs();
});

// ── Sessions ──────────────────────────────────────────────────────
async function loadSessions() {
    const res = await fetch("/sessions");
    const sessions = await res.json();
    renderSessions(sessions);
}

function renderSessions(sessions) {
    const list = document.getElementById("sessionList");
    list.innerHTML = "";

    if (sessions.length === 0) {
        list.innerHTML = `<p style="font-size:12px;color:var(--text-3);padding:4px 2px;">No chats yet</p>`;
        return;
    }

    sessions.forEach(s => {
        const item = document.createElement("div");
        item.className = "session-item" + (s.id === currentSessionId ? " active" : "");
        item.dataset.id = s.id;

        const pdfTag = s.pdf_name
            ? `<span class="session-pdf-tag">${escapeHtml(s.pdf_name.replace(".pdf",""))}</span>`
            : "";

        item.innerHTML = `
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <div class="session-info">
                <span class="session-title">${escapeHtml(s.title)}</span>
                ${pdfTag}
            </div>
            <button class="session-delete" onclick="deleteSession(event, ${s.id})" aria-label="Delete">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        `;
        item.addEventListener("click", () => loadSession(s.id, s.title, s.pdf_name));
        list.appendChild(item);
    });
}

async function loadSession(id, title, pdfName) {
    currentSessionId = id;
    activePdf = pdfName || null;

    document.getElementById("topbarTitle").textContent = title || "RAG Chatbot";
    updateActivePdfBadge();

    const res = await fetch(`/sessions/${id}/messages`);
    const messages = await res.json();

    const chatBody = document.getElementById("chatBody");
    chatBody.innerHTML = "";

    if (messages.length === 0) {
        showWelcome();
    } else {
        messages.forEach(m => {
            appendMessage(
                m.role === "user" ? "user" : "ai",
                m.content,
                m.sources || [],
                m.pdf_name || null
            );
        });
    }

    await loadSessions();
}

async function newChat() {
    currentSessionId = null;
    document.getElementById("topbarTitle").textContent = "RAG Chatbot";
    const chatBody = document.getElementById("chatBody");
    chatBody.innerHTML = "";
    showWelcome();
    updateActivePdfBadge();
    await loadSessions();
}

async function deleteSession(e, id) {
    e.stopPropagation();
    await fetch(`/sessions/${id}`, { method: "DELETE" });
    if (currentSessionId === id) await newChat();
    else await loadSessions();
}

function clearCurrentChat() { newChat(); }

// ── PDF selection ─────────────────────────────────────────────────
function selectPdf(name) {
    activePdf = name;
    updateActivePdfBadge();
    // Update all pdf items to show active state
    document.querySelectorAll(".pdf-item").forEach(el => {
        el.classList.toggle("active", el.dataset.name === name);
    });
    showToast(`📄 Switched to: ${name}`);
}

function updateActivePdfBadge() {
    const badge = document.getElementById("activePdfBadge");
    if (activePdf) {
        badge.textContent = `📄 ${activePdf}`;
        badge.style.display = "inline-flex";
    } else {
        badge.style.display = "none";
    }
}

// ── Send message ──────────────────────────────────────────────────
async function sendMessage() {
    const input = document.getElementById("userInput");
    const message = input.value.trim();
    if (!message || isLoading) return;

    if (!activePdf) {
        showToast("⚠️ Please select a PDF first from the sidebar.");
        return;
    }

    hideWelcome();
    appendMessage("user", message, [], null);
    input.value = "";
    autoResize(input);

    const typingId = showTyping();
    setLoading(true);

    try {
        const res = await fetch("/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message,
                session_id: currentSessionId,
                pdf_name: activePdf
            })
        });

        const data = await res.json();
        removeTyping(typingId);

        if (data.session_id && !currentSessionId) {
            currentSessionId = data.session_id;
        }

        appendMessage("ai", data.answer, data.sources || [], data.pdf || null);
        await loadSessions();

    } catch (err) {
        removeTyping(typingId);
        appendMessage("ai", "⚠️ Something went wrong. Please try again.", [], null);
    }

    setLoading(false);
}

// ── Render messages ───────────────────────────────────────────────
function appendMessage(sender, text, sources, pdfName) {
    const chatBody = document.getElementById("chatBody");

    const row = document.createElement("div");
    row.className = `msg-row ${sender}`;

    const avatar = document.createElement("div");
    avatar.className = `avatar ${sender === "user" ? "user-av" : "ai-av"}`;
    avatar.textContent = sender === "user" ? "U" : "AI";

    const wrap = document.createElement("div");
    wrap.className = "bubble-wrap";

    const bubble = document.createElement("div");
    bubble.className = `bubble ${sender === "user" ? "user-bubble" : "ai-bubble"}`;
    bubble.textContent = text;
    wrap.appendChild(bubble);

    // Source info: pdf name + page numbers
    if (sender === "ai" && (sources.length > 0 || pdfName)) {
        const sourcesDiv = document.createElement("div");
        sourcesDiv.className = "sources";

        // PDF name pill
        if (pdfName) {
            const pdfPill = document.createElement("span");
            pdfPill.className = "source-pill pdf-pill";
            pdfPill.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                </svg>
                ${escapeHtml(pdfName)}
            `;
            sourcesDiv.appendChild(pdfPill);
        }

        // Page number pills
        sources.forEach(page => {
            const pill = document.createElement("span");
            pill.className = "source-pill page-pill";
            pill.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="9 11 12 14 22 4"/>
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                </svg>
                Page ${page}
            `;
            sourcesDiv.appendChild(pill);
        });

        wrap.appendChild(sourcesDiv);
    }

    row.appendChild(avatar);
    row.appendChild(wrap);
    chatBody.appendChild(row);
    scrollToBottom();
}

// ── Typing indicator ──────────────────────────────────────────────
function showTyping() {
    const id = "typing-" + Date.now();
    const chatBody = document.getElementById("chatBody");

    const row = document.createElement("div");
    row.className = "msg-row ai";
    row.id = id;

    const avatar = document.createElement("div");
    avatar.className = "avatar ai-av";
    avatar.textContent = "AI";

    const wrap = document.createElement("div");
    wrap.className = "bubble-wrap";

    const bubble = document.createElement("div");
    bubble.className = "bubble ai-bubble typing";
    for (let i = 0; i < 3; i++) {
        const dot = document.createElement("div");
        dot.className = "typing-dot";
        bubble.appendChild(dot);
    }

    wrap.appendChild(bubble);
    row.appendChild(avatar);
    row.appendChild(wrap);
    chatBody.appendChild(row);
    scrollToBottom();
    return id;
}

function removeTyping(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

// ── PDF Upload ────────────────────────────────────────────────────
async function uploadPDF(file) {
    if (!file || !file.name.endsWith(".pdf")) {
        showToast("⚠️ Only PDF files are supported.");
        return;
    }

    const zone = document.getElementById("uploadZone");
    zone.innerHTML = `<p style="color:var(--accent-2);font-size:12px;">Indexing ${escapeHtml(file.name)}...</p>`;

    const formData = new FormData();
    formData.append("file", file);

    try {
        const res = await fetch("/upload", { method: "POST", body: formData });
        const data = await res.json();

        if (data.ok) {
            showToast(`✅ ${data.filename} — ${data.chunks} chunks indexed`);
            await loadPDFs();
            selectPdf(data.filename);
        } else {
            showToast(`❌ ${data.error}`);
        }
    } catch (e) {
        showToast("❌ Upload failed.");
    }

    resetUploadZone();
}

function resetUploadZone() {
    document.getElementById("uploadZone").innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        <p>Drop PDF or click to upload</p>
    `;
}

async function loadPDFs() {
    const res = await fetch("/pdfs");
    const pdfs = await res.json();
    const list = document.getElementById("pdfList");
    list.innerHTML = "";

    if (pdfs.length === 0) {
        list.innerHTML = `<p style="font-size:11px;color:var(--text-3);padding:2px 4px;">No PDFs yet</p>`;
        return;
    }

    pdfs.forEach(pdf => {
        const item = document.createElement("div");
        item.className = "pdf-item" + (pdf.name === activePdf ? " active" : "");
        item.dataset.name = pdf.name;
        item.innerHTML = `
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
            </svg>
            <span title="${escapeHtml(pdf.name)}">${escapeHtml(pdf.name)}</span>
            ${pdf.indexed
                ? `<span class="indexed-dot" title="Indexed"></span>`
                : `<span class="not-indexed" title="Not indexed">!</span>`
            }
        `;
        item.addEventListener("click", () => selectPdf(pdf.name));
        list.appendChild(item);
    });
}

// Drag and drop
function handleDragOver(e) {
    e.preventDefault();
    document.getElementById("uploadZone").classList.add("drag-over");
}

function handleDrop(e) {
    e.preventDefault();
    document.getElementById("uploadZone").classList.remove("drag-over");
    const file = e.dataTransfer.files[0];
    if (file) uploadPDF(file);
}

// ── Helpers ───────────────────────────────────────────────────────
function showWelcome() {
    document.getElementById("chatBody").innerHTML = `
        <div class="welcome" id="welcome">
            <div class="welcome-glow"></div>
            <div class="welcome-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z"/>
                    <path d="M2 17l10 5 10-5"/>
                    <path d="M2 12l10 5 10-5"/>
                </svg>
            </div>
            <h2>Ask anything about your document</h2>
            <p>Select a PDF from the sidebar, then ask questions. Answers will show the PDF name and exact page numbers.</p>
            <div class="quick-prompts">
                <button class="quick-btn" onclick="injectPrompt(this)">What is this module about?</button>
                <button class="quick-btn" onclick="injectPrompt(this)">Summarize the key concepts</button>
                <button class="quick-btn" onclick="injectPrompt(this)">Explain with an example</button>
            </div>
        </div>
    `;
}

function hideWelcome() {
    const w = document.getElementById("welcome");
    if (w) w.remove();
}

function injectPrompt(btn) {
    const input = document.getElementById("userInput");
    input.value = btn.textContent;
    input.focus();
    autoResize(input);
}

function toggleSidebar() {
    document.getElementById("sidebar").classList.toggle("collapsed");
}

function setLoading(state) {
    isLoading = state;
    document.getElementById("sendBtn").disabled = state;
}

function scrollToBottom() {
    const cb = document.getElementById("chatBody");
    cb.scrollTop = cb.scrollHeight;
}

function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
}

function autoResize(el) {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 130) + "px";
}

function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3500);
}