import os
from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename

from rag import get_answer, index_pdf, is_indexed, list_indexed_pdfs
from database import (
    init_db, create_session, delete_session, rename_session,
    get_all_sessions, save_message, get_messages,
    set_session_pdf, get_session_pdf
)

app = Flask(__name__)
app.config["UPLOAD_FOLDER"] = "documents"
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024 * 1024  # 32MB

init_db()


# ── Pages ─────────────────────────────────────────────────────────
@app.route("/")
def home():
    return render_template("index.html")


# ── Chat ──────────────────────────────────────────────────────────
@app.route("/chat", methods=["POST"])
def chat():
    data = request.get_json()
    user_message = data.get("message", "").strip()
    session_id = data.get("session_id")
    pdf_name = data.get("pdf_name")  # which PDF is active

    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    # Create session if needed
    if not session_id:
        session_id = create_session(title=user_message[:40], pdf_name=pdf_name)
    elif pdf_name:
        set_session_pdf(session_id, pdf_name)

    # Save user message
    save_message(session_id, "user", user_message)

    # Get conversation history for memory
    all_messages = get_messages(session_id)
    # Exclude the message we just saved (last one)
    history = all_messages[:-1] if all_messages else []

    # If no pdf_name passed, try to get it from the session
    if not pdf_name:
        pdf_name = get_session_pdf(session_id)

    try:
        result = get_answer(user_message, pdf_name=pdf_name, history=history)
        answer = result["answer"]
        sources = result["sources"]
        source_pdf = result["pdf"]
    except Exception as e:
        print("RAG ERROR:", e)
        import traceback
        traceback.print_exc()
        answer = "⚠️ Something went wrong. Please try again."
        sources = []
        source_pdf = None

    # Auto-rename session from first user message
    sessions = get_all_sessions()
    current = next((s for s in sessions if s["id"] == session_id), None)
    if current and current["title"] == "New Chat":
        rename_session(session_id, user_message[:40])

    # Save AI response with sources
    save_message(session_id, "assistant", answer, sources, source_pdf)

    return jsonify({
        "answer": answer,
        "sources": sources,
        "pdf": source_pdf,
        "session_id": session_id
    })


# ── Sessions ──────────────────────────────────────────────────────
@app.route("/sessions", methods=["GET"])
def sessions():
    return jsonify(get_all_sessions())


@app.route("/sessions", methods=["POST"])
def new_session():
    session_id = create_session(title="New Chat")
    return jsonify({"session_id": session_id})


@app.route("/sessions/<int:session_id>", methods=["DELETE"])
def remove_session(session_id):
    delete_session(session_id)
    return jsonify({"ok": True})


@app.route("/sessions/<int:session_id>/messages", methods=["GET"])
def session_messages(session_id):
    return jsonify(get_messages(session_id))


@app.route("/sessions/<int:session_id>/pdf", methods=["GET"])
def session_pdf(session_id):
    pdf = get_session_pdf(session_id)
    return jsonify({"pdf_name": pdf})


# ── PDF Upload ────────────────────────────────────────────────────
@app.route("/upload", methods=["POST"])
def upload_pdf():
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    if not file.filename.endswith(".pdf"):
        return jsonify({"error": "Only PDF files allowed."}), 400

    filename = secure_filename(file.filename)
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    filepath = os.path.join(app.config["UPLOAD_FOLDER"], filename)
    file.save(filepath)

    try:
        chunk_count, pdf_name = index_pdf(filepath)
        return jsonify({"ok": True, "filename": pdf_name, "chunks": chunk_count})
    except Exception as e:
        print("UPLOAD ERROR:", e)
        return jsonify({"error": str(e)}), 500


# ── List PDFs ─────────────────────────────────────────────────────
@app.route("/pdfs", methods=["GET"])
def list_pdfs():
    folder = app.config["UPLOAD_FOLDER"]
    if not os.path.exists(folder):
        return jsonify([])
    files = [f for f in os.listdir(folder) if f.endswith(".pdf")]
    # Mark which ones are indexed
    result = [{"name": f, "indexed": is_indexed(f)} for f in files]
    return jsonify(result)


if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=True)