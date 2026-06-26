import os
import re
from dotenv import load_dotenv

from langchain_cohere import CohereEmbeddings, ChatCohere
from langchain_chroma import Chroma
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

# ── LLM + Embeddings ──────────────────────────────────────────────
llm = ChatCohere(
    model="command-r-08-2024",
    cohere_api_key=os.getenv("COHERE_API_KEY"),
    timeout=30
)

embeddings = CohereEmbeddings(
    model="embed-english-v3.0",
    cohere_api_key=os.getenv("COHERE_API_KEY")
)

VECTORSTORE_BASE = "vectorstores"  # each PDF gets its own subfolder here


def _collection_name(pdf_name):
    """Convert filename to a safe ChromaDB collection directory name."""
    name = os.path.splitext(pdf_name)[0]          # remove .pdf
    name = re.sub(r"[^\w\-]", "_", name)           # replace special chars
    return name


def get_vectorstore(pdf_name):
    """Load the ChromaDB collection for a specific PDF."""
    persist_dir = os.path.join(VECTORSTORE_BASE, _collection_name(pdf_name))
    return Chroma(
        persist_directory=persist_dir,
        embedding_function=embeddings
    )


def index_pdf(pdf_path):
    """
    Index a PDF into its own isolated ChromaDB collection.
    Returns (chunk_count, pdf_name).
    """
    pdf_name = os.path.basename(pdf_path)
    persist_dir = os.path.join(VECTORSTORE_BASE, _collection_name(pdf_name))

    loader = PyPDFLoader(pdf_path)
    documents = loader.load()

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200
    )
    chunks = splitter.split_documents(documents)

    Chroma.from_documents(
        documents=chunks,
        embedding=embeddings,
        persist_directory=persist_dir
    )

    return len(chunks), pdf_name


def is_indexed(pdf_name):
    """Check if a PDF has already been indexed."""
    persist_dir = os.path.join(VECTORSTORE_BASE, _collection_name(pdf_name))
    return os.path.exists(persist_dir)


def list_indexed_pdfs():
    """Return list of PDF names that have been indexed."""
    if not os.path.exists(VECTORSTORE_BASE):
        return []
    return [
        d for d in os.listdir(VECTORSTORE_BASE)
        if os.path.isdir(os.path.join(VECTORSTORE_BASE, d))
    ]


# ── Greeting helpers ──────────────────────────────────────────────
def is_greeting(text):
    return bool(re.search(r'\b(hi|hello|hey)\b', text))

def is_thanks(text):
    return bool(re.search(r'\b(thanks|thank you)\b', text))

def is_exit(text):
    return bool(re.search(r'\b(bye|exit|quit)\b', text))


# ── Main RAG function ─────────────────────────────────────────────
def get_answer(query, pdf_name, history=None):
    """
    query    : user's question
    pdf_name : which PDF to search in
    history  : list of {role, content} dicts from recent messages
    """
    q = query.lower().strip()

    if is_greeting(q):
        return {"answer": "Hi! 👋 How can I help you?", "sources": [], "pdf": None}

    if is_thanks(q):
        return {"answer": "You're welcome! 😊", "sources": [], "pdf": None}

    if is_exit(q):
        return {"answer": "Goodbye! 👋", "sources": [], "pdf": None}

    if not pdf_name:
        return {
            "answer": "Please select or upload a PDF first before asking questions.",
            "sources": [],
            "pdf": None
        }

    # Load the correct per-PDF vectorstore
    vs = get_vectorstore(pdf_name)
    retriever = vs.as_retriever(search_kwargs={"k": 6})
    results = retriever.invoke(query)

    # Filter out very short chunks
    results = [r for r in results if len(r.page_content.strip()) > 100]

    if not results:
        return {
            "answer": "I couldn't find relevant information in this document. Try rephrasing your question.",
            "sources": [],
            "pdf": pdf_name
        }

    context = "\n\n".join(doc.page_content for doc in results)

    # Extract source page numbers + pdf name
    sources = []
    for doc in results:
        page = doc.metadata.get("page", None)
        if page is not None and (page + 1) not in sources:
            sources.append(page + 1)
    sources.sort()

    # Build conversation history string
    history_text = ""
    if history:
        # Take last 4 messages (2 exchanges)
        recent = history[-4:]
        history_lines = []
        for msg in recent:
            role = "User" if msg["role"] == "user" else "Assistant"
            history_lines.append(f"{role}: {msg['content']}")
        history_text = "\n".join(history_lines)

    # Build prompt with memory
    history_block = f"""Previous conversation:
{history_text}

""" if history_text else ""

    prompt = f"""You are a helpful assistant answering questions about a document called "{pdf_name}".
Use the context below to answer. Be detailed and helpful.
If the answer is not in the context, say so honestly.
If the user refers to something from earlier in the conversation, use the conversation history to understand what they mean.

{history_block}Context from "{pdf_name}":
{context}

Current question: {query}

Answer:"""

    response = llm.invoke(prompt)

    return {
        "answer": response.content,
        "sources": sources,
        "pdf": pdf_name
    }