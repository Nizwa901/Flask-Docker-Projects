# Project Documentation

## Docker Projects

**Author:** Nizwa

**Technology:** Python, Flask, Docker, SQLite, ChromaDB, Cohere API, LangChain

**Type:** Containerized Web Applications

---

## Overview

This documentation covers two projects built and deployed using Docker:

| Project | Description |
|---------|-------------|
| **DocMind — RAG Chatbot Web App** | A full-stack web application for chatting with PDF documents using RAG |
| **Flask Authentication App** | A user authentication system with login, signup, and session management |

Both projects were containerized using Docker, meaning they run inside isolated containers and can be deployed on any machine without setup issues.

---

## What is Docker?

Docker packages an application and all its dependencies into a **container** — a lightweight, portable unit that runs the same way on any machine.

```
Your Code + Libraries + Config
         ↓
      Dockerfile
         ↓
    Docker Image
         ↓
  Docker Container (Running App)
```

---

# Project 1 — DocMind RAG Chatbot Web App

## Overview

DocMind is a full-stack RAG (Retrieval-Augmented Generation) chatbot web application. Users can upload PDF documents through a browser interface and ask questions about them. The app retrieves relevant content from the PDF and generates accurate answers using Cohere's LLM.

---

## Tech Stack

| Tool / Library | Purpose |
|----------------|---------|
| Python | Core programming language |
| Flask | Web framework — handles routes and API endpoints |
| Cohere API (`command-r-08-2024`) | LLM for answer generation |
| Cohere Embeddings (`embed-english-v3.0`) | Converting text to vectors |
| ChromaDB | Per-PDF isolated vector database |
| LangChain | PDF loading, text splitting, embeddings |
| SQLite (`chat_history.db`) | Stores chat sessions and message history |
| Docker + Docker Compose | Containerization and deployment |
| HTML + CSS + JavaScript | Frontend glassmorphism UI |

---

## Project Structure

```
docmind-rag/
├── app.py                  # Flask app — all routes and API endpoints
├── rag.py                  # RAG pipeline — indexing, retrieval, generation
├── database.py             # SQLite database — sessions and messages
├── create_vectorestore.py  # One-time script to pre-index a PDF
├── templates/
│   └── index.html          # Main chat UI (glassmorphism design)
├── static/
│   ├── style.css           # UI styling
│   └── script.js           # Frontend logic
├── documents/              # Uploaded PDFs are stored here
├── vectorstores/           # Per-PDF ChromaDB collections stored here
├── chat_history.db         # SQLite database file
├── Dockerfile              # Docker build instructions
├── docker-compose.yml      # Docker Compose configuration
├── requirements.txt        # Python dependencies
├── .env                    # API keys (never upload)
├── .env.example            # Placeholder keys for reference
└── .gitignore
```

---

## How It Works

### Full Application Flow

```
User (Browser)
    ↓
[Flask Routes - app.py]
    ↓
┌────────────────────────────────────┐
│  /upload  → index_pdf()            │  PDF uploaded → chunked → embedded → ChromaDB
│  /chat    → get_answer()           │  Question → retrieve chunks → Cohere LLM → answer
│  /sessions → get_all_sessions()    │  Load/save chat history from SQLite
│  /pdfs    → list_pdfs()            │  List uploaded and indexed PDFs
└────────────────────────────────────┘
    ↓
[rag.py]          → RAG pipeline
[database.py]     → SQLite session management
```

### RAG Pipeline (`rag.py`)

```
PDF File
    ↓
[PyPDFLoader]                    → Load PDF pages
    ↓
[RecursiveCharacterTextSplitter] → Split into chunks (1000 chars, 200 overlap)
    ↓
[CohereEmbeddings]               → Convert chunks to vectors
    ↓
[ChromaDB - per PDF collection]  → Store vectors in vectorstores/<pdf_name>/
    ↓
User Question
    ↓
[Retriever - top 6 chunks]       → Find most similar chunks
    ↓
[Cohere LLM - command-r-08-2024] → Generate answer with context + history
    ↓
Answer + Source Page Numbers
```

---

## Key Features

### 1. Per-PDF Isolated Vector Stores
Each uploaded PDF gets its own separate ChromaDB collection stored in `vectorstores/<pdf_name>/`. This means multiple PDFs can be indexed and switched between without interference.

### 2. Conversation Memory
The last 4 messages (2 exchanges) from the chat history are included in every prompt so the LLM can understand follow-up questions.

### 3. SQLite Chat History (`database.py`)
Two tables are used:

| Table | Stores |
|-------|--------|
| `sessions` | Session ID, title, active PDF, created time |
| `messages` | Role, content, source pages, PDF name, timestamp |

Sessions are auto-titled from the first user message. Sessions can be renamed, deleted, and switched between.

### 4. Source Page Numbers
Every answer includes the page numbers from the PDF where the answer was found, so users can verify the source.

### 5. Glassmorphism UI
The frontend (`index.html`, `style.css`, `script.js`) features:
- Animated background orbs
- Drag-and-drop PDF upload zone
- Sidebar with chat history and PDF list
- Quick prompt buttons
- Auto-resizing text input

### 6. Greeting Detection
Before running RAG, the app checks if the user is greeting or saying thanks:
```python
is_greeting()  → "Hi! How can I help you?"
is_thanks()    → "You're welcome!"
is_exit()      → "Goodbye!"
```

---

## Flask API Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/` | Serve main chat UI |
| POST | `/chat` | Send message, get AI answer |
| GET | `/sessions` | Get all chat sessions |
| POST | `/sessions` | Create new session |
| DELETE | `/sessions/<id>` | Delete a session |
| GET | `/sessions/<id>/messages` | Get messages for a session |
| GET | `/sessions/<id>/pdf` | Get active PDF for a session |
| POST | `/upload` | Upload and index a PDF |
| GET | `/pdfs` | List all uploaded PDFs |

---

## Docker Setup

### Dockerfile
Builds the app image — installs Python dependencies and copies project files into the container.

### docker-compose.yml
Defines the service configuration:
- Builds from local Dockerfile
- Exposes port `5000`
- Reads API keys from `.env` file
- Mounts volumes so data persists outside the container:

| Volume | Purpose |
|--------|---------|
| `./documents` | Uploaded PDFs |
| `./vectorstore` | ChromaDB vector data |
| `./chat_history.db` | SQLite chat history |
| `./chroma.sqlite3` | ChromaDB metadata |

### Run Commands
```bash
# Build and start the app
docker-compose up --build

# Stop the app
docker-compose down

# Run in background
docker-compose up -d
```

---

## Security

- Cohere API key stored in `.env` file
- `.env` excluded from version control via `.gitignore`
- File upload restricted to `.pdf` only
- Max upload size set to 32MB

---

---

# Project 2 — Flask Authentication App

## Overview

A user authentication web application built with Flask and SQLite. Users can register a new account, log in with a username and password, access a protected dashboard, and log out. Passwords are securely hashed before storing in the database.

---

## Tech Stack

| Tool / Library | Purpose |
|----------------|---------|
| Python | Core programming language |
| Flask | Web framework |
| SQLite (`users.db`) | Stores user credentials |
| Werkzeug | Password hashing and verification |
| Flask Sessions | Keeps user logged in across pages |
| Docker | Containerization |
| HTML (Jinja2 templates) | Login, Signup, Dashboard pages |

---

## Project Structure

```
flask-auth/
├── app.py              # Flask app — all routes
├── users.db            # SQLite database (auto-created)
├── templates/
│   ├── login.html      # Login page
│   ├── signup.html     # Signup page
│   └── dashboard.html  # Protected dashboard page
├── requirements.txt    # flask, werkzeug
└── Dockerfile
```

---

## How It Works

### Application Flow

```
User visits /
    ↓
Redirected to /login
    ↓
┌─────────────────────────────────────┐
│  /signup → hash password → save DB  │
│  /login  → verify hash  → session  │
│  /dashboard → check session         │
│  /logout → clear session            │
└─────────────────────────────────────┘
```

### Password Security

Passwords are never stored as plain text. Werkzeug handles hashing:

```python
# On signup — hash and store
hashed_password = generate_password_hash(password)

# On login — verify
check_password_hash(stored_hash, entered_password)
```

---

## Routes

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/` | Redirect to login |
| GET/POST | `/signup` | Register new user |
| GET/POST | `/login` | Log in existing user |
| GET | `/dashboard` | Protected page (requires login) |
| GET | `/logout` | Clear session and redirect to login |

---

## SQLite Database

One table — `users`:

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Auto-increment primary key |
| `username` | TEXT | Unique username |
| `password` | TEXT | Hashed password |

---

## Docker Setup

### Run Commands
```bash
# Build image
docker build -t flask-auth .

# Run container
docker run -p 5000:5000 flask-auth
```

---

## What Was Learned Across Both Projects

- How to build and structure a Flask web application
- How to create and manage REST API routes in Flask
- How to use SQLite for persistent data storage
- How to hash and verify passwords securely using Werkzeug
- How to manage user sessions in Flask
- How to build a complete RAG pipeline inside a web app
- How to isolate vector stores per document in ChromaDB
- How to maintain conversation memory across chat turns
- How to write a Dockerfile and docker-compose.yml
- How Docker volumes work to persist data outside containers
- How to run, stop, and manage Docker containers

---

*Documented on 15 June 2026*
