# AI Chief of Staff

Your personal command center — triage your inbox, prep for meetings, scan market signals, and hold yourself accountable.

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- A Google Cloud project (see setup below)

### 1. Google Cloud Setup (one-time)
1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project
3. Enable these APIs: **Gmail API**, **Google Calendar API**, **Google Drive API**
4. Go to **OAuth consent screen** → External → add your email as a test user
5. Go to **Credentials** → Create OAuth 2.0 Client ID → Web application
6. Add redirect URI: `http://localhost:8000/auth/callback`
7. Download your `client_id` and `client_secret`

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
# Fill in all values in .env (see below)
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup (new terminal)
```bash
cd frontend
npm install
npm run dev
```

App opens at **http://localhost:5173**

### 4. Required API Keys
| Key | When needed | Where to get |
|-----|-------------|-------------|
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Phase 1 (login) | Google Cloud Console (step 1) |
| `ANTHROPIC_API_KEY` | Phase 2+ (all AI features) | [console.anthropic.com](https://console.anthropic.com) |
| `EXA_API_KEY` | Phase 3+ (meeting dossiers) | [exa.ai](https://exa.ai) — free tier |

Embeddings and TTS run locally — no extra API key needed.

### 5. Generate Security Keys
```bash
# ENCRYPTION_KEY (for token encryption)
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"

# JWT_SECRET_KEY
python -c "import secrets; print(secrets.token_hex(32))"
```

## Architecture

```
Phase 1 ✅  Foundation: Auth + DB + ChromaDB + Personal Memory
Phase 2     Comms Management: Gmail triage + Ghostwriter
Phase 3     Briefing Room: Calendar + Exa.ai dossiers
Phase 4     Action Items: To-dos + Calendar blocks + Apple Reminders
Phase 5     Market Scan: RSS/Twitter + TTS audio briefing
Phase 6     Goal Setting: Weekly calendar audit + accountability
Phase 7     Orchestrator: Automated scheduling + cross-module triggers
```

## Modules

| Module | Path | Schedule |
|--------|------|----------|
| Comms Management | `/comms` | Daily (configurable) |
| Briefing Room | `/briefing` | Daily (configurable) |
| Market Scan | `/market-scan` | Daily (configurable) |
| Goal Setting | `/goal-setting` | Weekly (configurable) |
| Personal Memory | `/memory` | On-demand |
| Action Items | `/action-items` | Always-on |

All modules have a "Run Now" button for on-demand execution.
