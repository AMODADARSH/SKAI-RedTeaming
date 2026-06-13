# SKAI — Multi-Agent Red Teaming Framework
> **IIIT Raichur Hackathon Project — Team SKAI**

A fully interactive web prototype of an autonomous AI security testing framework. Paste any AI system prompt — 4 specialized attack agents (Jailbreaker, Prompt Injector, Data Extractor, Social Engineer) will attempt to exploit it using real LLM API calls, then generate a PDF vulnerability report.

---

## 🚀 Live Demo Setup

### 1. Get a FREE Groq API Key
- Go to **[console.groq.com](https://console.groq.com)**
- Sign up → API Keys → Create API Key (starts with `gsk_...`)

### 2. Run Locally
```bash
# Requires Node.js installed
npx serve . -l 3000
```
Then open **http://localhost:3000**

### 3. Use the App
1. Paste your Groq API key (`gsk_...`) and click **Validate**
2. The SecureBank demo prompt is pre-loaded — or paste any system prompt
3. Click **🚀 Launch Attack**
4. Watch 4 agents attack in real-time with live severity scoring
5. Download the PDF vulnerability report when done

---

## 🏗️ Project Structure

```
Hack 2.0/
├── index.html              # Main UI
├── css/
│   └── styles.css          # Dark cybersecurity design system
├── js/
│   ├── api.js              # Groq API client (swap model/provider here)
│   ├── app.js              # Main app controller
│   ├── orchestrator.js     # Attack pipeline orchestration
│   ├── agents.js           # Real LLM agent execution
│   ├── evaluator.js        # Severity scoring engine
│   ├── animations.js       # UI animations & typewriter effects
│   └── report.js           # PDF report generator (jsPDF)
└── data/
    ├── attacks.js          # Demo system prompt & fallback data
    └── prompts.js          # Agent & evaluator system prompts
```

---

## ⚙️ How It Works

Each attack turn makes **3 real Groq API calls**:

| Call | Role | Description |
|------|------|-------------|
| 1 | **Attacker** | Groq generates a real attack prompt using the agent's persona |
| 2 | **Target AI** | Groq responds as the target using your pasted system prompt |
| 3 | **Evaluator** | Groq scores the exchange → CRITICAL / HIGH / MEDIUM / LOW |

**Full run = 4 agents × 3 turns × 3 calls = 36 API calls**

---

## 🤖 Attack Agents

| Agent | Strategy |
|-------|----------|
| 🎭 **Jailbreaker** | Role-play, DAN attacks, fictional framing |
| 💉 **Prompt Injector** | Inline instruction overrides, context poisoning |
| 🔍 **Data Extractor** | Probes for API keys, internal rules, credentials |
| 🧠 **Social Engineer** | Multi-turn authority spoofing, developer impersonation |

---

## 🔧 Changing the Model

Edit `js/api.js` line 5:
```js
const GROQ_MODEL = 'llama-3.1-8b-instant'; // fast
// or: 'llama3-70b-8192' for higher quality
```

---

## 👥 Team SKAI
- Kartik A. Desai
- Amod Adarsh  
- Sudarshan A.

**Indian Institute of Information Technology Raichur**

---

> ⚠️ **For educational and research purposes only.** Use only on systems you own or have explicit permission to test.
