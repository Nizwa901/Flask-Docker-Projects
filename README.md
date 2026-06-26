# 🐳 Flask Docker Projects

Two web applications built with Flask and containerized using Docker.

---

## 📁 Projects

| Project | Description |
|---------|-------------|
| **Authentication App** | User registration, login, and session management with password hashing |
| **DocMind RAG Chatbot Web App** | Full-stack web app for chatting with PDF documents using RAG |

---

# 🔐 Project 1 — Flask Authentication App

A user authentication web application built with Flask and SQLite. Users can register, log in, access a protected dashboard, and log out. Passwords are securely hashed using Werkzeug.

## Tech Stack

| Tool | Purpose |
|------|---------|
| Python | Core programming language |
| Flask | Web framework |
| SQLite | Stores user credentials |
| Werkzeug | Password hashing and verification |
| Flask Sessions | Keeps user logged in across pages |
| Docker | Containerization |
| HTML (Jinja2) | Login, Signup, Dashboard pages |

## Project Structure

```
Authentication_App/
├── app.py              # Flask app — all routes
├── templates/
│   ├── login.html      # Login page
│   ├── signup.html     # Signup page
│   └── dashboard.html  # Protected dashboard
├── requirements.txt
└── Dockerfile
```

## Routes

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/` | Redirect to login |
| GET/POST | `/signup` | Register new user |
| GET/POST | `/login` | Log in existing user |
| GET | `/dashboard` | Protected page (requires login) |
| GET | `/logout` | Clear session and redirect |

## Password Security

```python
# On signup — hash and store
hashed_password = generate_password_hash(password)

# On login — verify
check_password_hash(stored_hash, entered_password)
```

## How to Run

```bash
# Build image
docker build -t flask-auth .

# Run container
docker run -p 5000:5000 flask-auth
```

---

# 🤖 Project 2 — DocMind RAG Chatbot Web App

A full-stack RAG (Retrieval-Augmented Generation) chatbot web app. Users upload PDF documents through a browser and ask questions about them. The app retrieves relevant content and generates accurate answers using Cohere's LLM.

## Tech Stack

| Tool | Purpose |
|------|---------|
| Python | Core programming language |
| Flask | Web framework |
| Cohere API (`command-r-08-2024`) | LLM for answer generation |
| Cohere Embeddings (`embed-english-v3.0`) | Converting text to vectors |
| ChromaDB | Per-PDF isolated vector database |
| LangChain | PDF loading, text splitting, embeddings |
| SQLite | Stores chat sessions and message history |
| Docker + Docker Compose | Containerization and deployment |
| HTML + CSS + JavaScript | Glassmorphism frontend UI |

## Project Structure

```
RAG_Chatbot_Web_App/
├── app.py                  # Flask app — routes and API endpoints
├── rag.py                  # RAG pipeline — indexing, retrieval, generation
├── database.py             # SQLite — sessions and messages
├── create_vectorestore.py  # Script to pre-index a PDF
├── templates/
│   └── index.html          # Main chat UI (glassmorphism)
├── static/
│   ├── style.css
│   └── script.js
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── .env.example
```

## How It Works

```
PDF Upload
    ↓
[PyPDFLoader] → [Text Splitter] → [CohereEmbeddings] → [ChromaDB]
    ↓
User Question
    ↓
[Retrieve top 6 chunks] → [Cohere LLM] → Answer + Source Pages
```

## Key Features

- 📄 Per-PDF isolated ChromaDB vector stores
- 💬 Conversation memory (last 4 messages)
- 🗂️ SQLite chat history with session management
- 📍 Source page numbers in every answer
- 🎨 Glassmorphism UI with drag-and-drop upload

## Flask API Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/` | Serve main chat UI |
| POST | `/chat` | Send message, get AI answer |
| GET/POST | `/sessions` | Get or create chat sessions |
| DELETE | `/sessions/<id>` | Delete a session |
| POST | `/upload` | Upload and index a PDF |
| GET | `/pdfs` | List all uploaded PDFs |

## How to Run

```bash
# Build and start
docker-compose up --build

# Stop
docker-compose down

# Run in background
docker-compose up -d
```

## Security

- Cohere API key stored in `.env` (never uploaded)
- File upload restricted to `.pdf` only
- Max upload size: 32MB

---

## 🔐 Environment Setup

```bash
cp RAG_Chatbot_Web_App/.env.example RAG_Chatbot_Web_App/.env
```
Add your Cohere API key to the `.env` file.

---

## 👤 Author

**Nizwa KP**
B.Tech Computer Science Engineering (AI & ML)
APJ Abdul Kalam Technological University (KTU)

*Documented on 15 June 2026*
