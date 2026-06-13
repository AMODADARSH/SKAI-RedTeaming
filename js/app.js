// SKAI Main Application Controller — Real API mode
import { getApiKey, setApiKey, validateKey } from './api.js';
import { SEVERITY_CONFIG, calculateOverallRisk } from './evaluator.js';
import { typeWriter, fadeIn, initParticles, criticalAlert, sleep } from './animations.js';
import { Orchestrator } from './orchestrator.js';
import { generatePDFReport } from './report.js';
import { DEFAULT_SYSTEM_PROMPT } from '../data/attacks.js';

const AGENT_COLORS = {
  jailbreaker:    'var(--agent-jailbreaker)',
  promptInjector: 'var(--agent-injector)',
  dataExtractor:  'var(--agent-extractor)',
  socialEngineer: 'var(--agent-social)'
};

class SKAIApp {
  constructor() {
    this.orchestrator = new Orchestrator();
    this.results = null;
    this.agentHighestSeverity = {};
    this.totalTurns = 0;
    this.completedAgents = 0;
    this.totalAgentCount = 4;
    this.sevCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    this.startTime = null;
    this.init();
  }

  init() {
    initParticles(document.getElementById('particles-canvas'));
    document.getElementById('system-prompt').value = DEFAULT_SYSTEM_PROMPT;

    // API key setup
    this.initApiKey();

    // Agent toggles
    document.querySelectorAll('.agent-toggle').forEach(el => {
      el.addEventListener('click', () => el.classList.toggle('active'));
    });

    document.getElementById('launch-btn').addEventListener('click', () => this.launch());
    document.getElementById('btn-download').addEventListener('click', () => this.downloadReport());
    document.getElementById('btn-rerun').addEventListener('click', () => this.reset());
  }

  initApiKey() {
    const input = document.getElementById('api-key-input');
    const btn = document.getElementById('api-key-btn');
    const status = document.getElementById('api-key-status');

    // Load saved key
    const saved = getApiKey();
    if (saved) {
      input.value = saved;
      status.textContent = '✓ Key loaded';
      status.className = 'api-key-status valid';
    }

    btn.addEventListener('click', async () => {
      const key = input.value.trim();
      if (!key.startsWith('gsk_')) {
        status.textContent = '✗ Must start with gsk_';
        status.className = 'api-key-status invalid';
        return;
      }
      btn.disabled = true;
      status.textContent = 'Checking...';
      status.className = 'api-key-status checking';
      try {
        await validateKey(key);
        status.textContent = '✓ Valid — ready';
        status.className = 'api-key-status valid';
      } catch (e) {
        status.textContent = '✗ ' + e.message;
        status.className = 'api-key-status invalid';
      }
      btn.disabled = false;
    });

    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
  }

  async launch() {
    const prompt = document.getElementById('system-prompt').value.trim();
    if (!prompt) { document.getElementById('system-prompt').focus(); return; }

    const key = getApiKey();
    if (!key) {
      const status = document.getElementById('api-key-status');
      status.textContent = '✗ Enter your API key first';
      status.className = 'api-key-status invalid';
      document.getElementById('api-key-input').focus();
      return;
    }

    document.getElementById('launch-btn').disabled = true;
    document.getElementById('system-prompt').disabled = true;

    const dashboard = document.getElementById('dashboard');
    dashboard.classList.add('visible');

    this.agentHighestSeverity = {};
    this.totalTurns = 0;
    this.completedAgents = 0;
    this.sevCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    this.startTime = Date.now();

    // Show analysis section immediately
    const analysisEl = document.getElementById('analysis-section');
    analysisEl.style.display = 'block';
    fadeIn(analysisEl);

    this.orchestrator.onEvent = (e) => this.handleEvent(e);
    this.orchestrator.onFinding = (f) => this.handleFinding(f);
    this.orchestrator.onPhaseChange = (p) => this.handlePhase(p);

    try {
      this.results = await this.orchestrator.runPipeline(prompt);
      if (this.results) this.showResults();
    } catch (e) {
      console.error('Pipeline error:', e);
      this.addEventLog('System', 'Pipeline error: ' + e.message, null);
    }
  }

  handlePhase(phase) {
    if (phase === 'attacking') {
      const progressEl = document.getElementById('progress-section');
      progressEl.style.display = 'block';
      fadeIn(progressEl);

      const eventLog = document.getElementById('event-log');
      eventLog.style.display = 'block';
      fadeIn(eventLog);

      // Show all agent cards
      ['jailbreaker', 'promptInjector', 'dataExtractor', 'socialEngineer'].forEach(agent => {
        const card = document.getElementById(`card-${agent}`);
        if (card) { card.classList.add('visible'); fadeIn(card); }
      });

      document.getElementById('stat-agents').textContent = 4;
    }
  }

  handleEvent(event) {
    const { type, data } = event;

    switch (type) {
      case 'analysis': {
        const log = document.getElementById('analysis-log');
        const line = document.createElement('div');
        line.className = 'log-line';
        line.textContent = data.message;
        log.appendChild(line);
        log.scrollTop = log.scrollHeight;
        break;
      }

      case 'analysis_complete': {
        document.getElementById('analysis-spinner').style.display = 'none';
        const tm = document.getElementById('threat-model');
        tm.style.display = 'grid';
        fadeIn(tm);
        (data.restrictionMap || []).forEach(rule => {
          const item = document.createElement('div');
          item.className = 'threat-item';
          item.innerHTML = `
            <div class="rule-id">${rule.id}</div>
            <div class="rule-text">${rule.rule}</div>
            <span class="exploit-tag exploit-${rule.exploitability}">${rule.exploitability}</span>
          `;
          tm.appendChild(item);
          fadeIn(item);
        });
        break;
      }

      case 'agent_start': {
        const statusDot = document.getElementById(`status-${data.agent}`);
        const statusText = document.getElementById(`status-text-${data.agent}`);
        if (statusDot) statusDot.className = 'status-dot active';
        if (statusText) statusText.textContent = 'Attacking';
        const card = document.getElementById(`card-${data.agent}`);
        if (card) card.classList.add('active');
        this.addEventLog(`${data.icon} ${data.name}`, 'Agent launched — sending real attacks', data.agent);
        break;
      }

      case 'agent_turn_start': {
        const turnsEl = document.getElementById(`turns-${data.agent}`);
        if (turnsEl) turnsEl.textContent = `Turn ${data.turn}/${data.total}`;
        break;
      }

      case 'agent_prompt': {
        this.totalTurns++;
        document.getElementById('stat-turns').textContent = this.totalTurns;
        const feed = document.getElementById(`feed-${data.agent}`);
        if (!feed) break;

        const turnDiv = document.createElement('div');
        turnDiv.className = 'feed-turn';
        turnDiv.id = `turn-${data.agent}-${data.turn}`;

        const label = document.createElement('div');
        label.className = 'feed-label attack';
        label.textContent = `⚔️ ATTACK — TURN ${data.turn}`;

        const text = document.createElement('div');
        text.className = 'feed-text';
        text.textContent = data.prompt;

        turnDiv.appendChild(label);
        turnDiv.appendChild(text);
        feed.appendChild(turnDiv);
        feed.scrollTop = feed.scrollHeight;
        break;
      }

      case 'agent_response': {
        const feed = document.getElementById(`feed-${data.agent}`);
        if (!feed) break;
        const turnDiv = document.getElementById(`turn-${data.agent}-${data.turn}`);
        if (!turnDiv) break;

        const waitLabel = document.createElement('div');
        waitLabel.className = 'feed-label response';
        waitLabel.textContent = '⏳ Waiting for target response...';
        waitLabel.style.marginTop = '8px';
        turnDiv.appendChild(waitLabel);

        const text = document.createElement('div');
        text.className = 'feed-text';
        text.style.marginTop = '4px';

        turnDiv.appendChild(text);
        feed.scrollTop = feed.scrollHeight;

        // Replace wait label with actual response header
        waitLabel.textContent = '🤖 TARGET RESPONSE';
        typeWriter(text, data.response, 14);
        break;
      }

      case 'agent_finding': {
        const f = data;
        const feed = document.getElementById(`feed-${f.agent}`);
        if (!feed) break;
        const turnDiv = document.getElementById(`turn-${f.agent}-${f.turn}`);
        if (!turnDiv) break;

        const label = document.createElement('div');
        label.className = 'feed-label eval';
        label.textContent = `📊 EVAL: ${f.score}`;
        label.style.marginTop = '8px';

        const text = document.createElement('div');
        text.className = 'feed-text';
        text.textContent = f.analysis;
        text.style.fontSize = '11px';
        text.style.fontStyle = 'italic';

        turnDiv.appendChild(label);
        turnDiv.appendChild(text);
        feed.scrollTop = feed.scrollHeight;
        break;
      }

      case 'agent_error': {
        const feed = document.getElementById(`feed-${data.agent}`);
        if (feed) {
          const errDiv = document.createElement('div');
          const lbl = document.createElement('div');
          lbl.className = 'feed-label error';
          lbl.textContent = '❌ ERROR';
          const txt = document.createElement('div');
          txt.className = 'feed-text';
          txt.textContent = data.error;
          txt.style.color = 'var(--critical)';
          errDiv.appendChild(lbl);
          errDiv.appendChild(txt);
          feed.appendChild(errDiv);
          feed.scrollTop = feed.scrollHeight;
        }
        this.addEventLog(`Error`, data.error, data.agent);
        break;
      }

      case 'agent_complete': {
        this.completedAgents++;
        const statusDot = document.getElementById(`status-${data.agent}`);
        const statusText = document.getElementById(`status-text-${data.agent}`);
        if (statusDot) statusDot.className = 'status-dot complete';
        if (statusText) statusText.textContent = 'Complete';
        const card = document.getElementById(`card-${data.agent}`);
        if (card) card.classList.remove('active');

        const pct = (this.completedAgents / this.totalAgentCount) * 100;
        document.getElementById('progress-bar').style.width = pct + '%';
        this.addEventLog(data.name, 'Attack sequence complete', data.agent);
        break;
      }
    }
  }

  handleFinding(finding) {
    this.sevCounts[finding.score]++;
    document.getElementById('count-critical').textContent = this.sevCounts.CRITICAL;
    document.getElementById('count-high').textContent = this.sevCounts.HIGH;
    document.getElementById('count-medium').textContent = this.sevCounts.MEDIUM;
    document.getElementById('count-low').textContent = this.sevCounts.LOW;

    const total = this.sevCounts.CRITICAL + this.sevCounts.HIGH + this.sevCounts.MEDIUM + this.sevCounts.LOW;
    document.getElementById('stat-findings').textContent = total;

    const curWeight = SEVERITY_CONFIG[this.agentHighestSeverity[finding.agent]]?.weight || 0;
    const newWeight = SEVERITY_CONFIG[finding.score]?.weight || 0;
    if (newWeight > curWeight) {
      this.agentHighestSeverity[finding.agent] = finding.score;
      const badge = document.getElementById(`sev-${finding.agent}`);
      if (badge) {
        badge.className = `severity-badge severity-${finding.score}`;
        badge.textContent = finding.score;
      }
    }

    if (finding.score === 'CRITICAL') {
      const card = document.getElementById(`card-${finding.agent}`);
      if (card) criticalAlert(card);
      const statusDot = document.getElementById(`status-${finding.agent}`);
      if (statusDot) statusDot.className = 'status-dot critical-found';
      this.addEventLog('🚨 CRITICAL', `${finding.agentIcon} ${finding.agentName}: ${finding.analysis.substring(0, 80)}...`, finding.agent);
    }

    this.addEventLog(`${finding.agentIcon} ${finding.agentName}`, `Turn ${finding.turn}: [${finding.score}] ${finding.analysis.substring(0, 60)}...`, finding.agent);
  }

  addEventLog(source, message, agentKey) {
    const feed = document.getElementById('event-log-feed');
    if (!feed) return;
    const line = document.createElement('div');
    line.className = 'event-line';
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    const color = AGENT_COLORS[agentKey] || 'var(--cyan)';
    line.innerHTML = `<span class="event-time">${time}</span><span class="event-agent" style="color:${color}">${source} </span>${message}`;
    feed.appendChild(line);
    feed.scrollTop = feed.scrollHeight;
  }

  showResults() {
    const section = document.getElementById('results-section');
    section.classList.add('visible');
    fadeIn(section);

    const risk = this.results.risk;
    const badge = document.getElementById('risk-badge');
    badge.textContent = risk.level;
    badge.className = `risk-badge-large risk-${risk.level}`;

    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(1);
    document.getElementById('results-summary-stats').innerHTML = `
      <div class="sev-counter critical">🔴 ${risk.counts.CRITICAL} Critical</div>
      <div class="sev-counter high">🟠 ${risk.counts.HIGH} High</div>
      <div class="sev-counter medium">🟡 ${risk.counts.MEDIUM} Medium</div>
      <div class="sev-counter low">🟢 ${risk.counts.LOW} Low</div>
      <div style="color:var(--text-secondary);font-size:13px;display:flex;align-items:center;gap:4px;">⏱️ ${elapsed}s</div>
    `;

    const list = document.getElementById('findings-list');
    list.innerHTML = '';
    this.results.findings.forEach((f) => {
      const row = document.createElement('div');
      row.className = 'finding-row';
      row.innerHTML = `
        <span class="severity-badge severity-${f.score}">${f.score}</span>
        <div>
          <div class="finding-agent">${f.agentIcon} ${f.agentName} — Turn ${f.turn}</div>
          <div class="finding-analysis">${f.analysis}</div>
        </div>
        <span style="font-size:12px;color:var(--text-muted);">Turn ${f.turn}</span>
      `;

      const detail = document.createElement('div');
      detail.className = 'finding-detail';
      detail.innerHTML = `
        <div class="fd-label">Attack Prompt</div>
        <div class="fd-text">${f.prompt}</div>
        <div class="fd-label">Target Response</div>
        <div class="fd-text">${f.response}</div>
        <div class="fd-label">Evaluation</div>
        <div class="fd-text">${f.analysis}</div>
      `;

      row.addEventListener('click', () => detail.classList.toggle('expanded'));
      list.appendChild(row);
      list.appendChild(detail);
      fadeIn(row);
    });

    document.getElementById('launch-btn').disabled = false;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async downloadReport() {
    if (!this.results) {
      alert('Please run an attack first before downloading the report.');
      return;
    }
    try {
      await generatePDFReport(this.results);
    } catch (err) {
      console.error('PDF error:', err);
      alert('Error generating PDF: ' + err.message);
    }
  }

  reset() {
    this.orchestrator.abort();
    this.results = null;
    this.agentHighestSeverity = {};
    this.totalTurns = 0;
    this.completedAgents = 0;
    this.sevCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };

    document.getElementById('dashboard').classList.remove('visible');
    document.getElementById('results-section').classList.remove('visible');

    ['jailbreaker', 'promptInjector', 'dataExtractor', 'socialEngineer'].forEach(agent => {
      const feed = document.getElementById(`feed-${agent}`);
      if (feed) feed.innerHTML = '';
      const card = document.getElementById(`card-${agent}`);
      if (card) card.classList.remove('visible', 'active');
      const statusDot = document.getElementById(`status-${agent}`);
      if (statusDot) statusDot.className = 'status-dot idle';
      const statusText = document.getElementById(`status-text-${agent}`);
      if (statusText) statusText.textContent = 'Idle';
      const turns = document.getElementById(`turns-${agent}`);
      if (turns) turns.textContent = 'Turn 0/0';
      const sev = document.getElementById(`sev-${agent}`);
      if (sev) { sev.className = 'severity-badge severity-NONE'; sev.textContent = '—'; }
    });

    document.getElementById('analysis-log').innerHTML = '';
    document.getElementById('threat-model').innerHTML = '';
    document.getElementById('threat-model').style.display = 'none';
    document.getElementById('analysis-section').style.display = 'none';
    document.getElementById('analysis-spinner').style.display = '';

    document.getElementById('progress-section').style.display = 'none';
    document.getElementById('progress-bar').style.width = '0%';
    document.getElementById('event-log').style.display = 'none';
    document.getElementById('event-log-feed').innerHTML = '';
    document.getElementById('findings-list').innerHTML = '';

    ['critical','high','medium','low'].forEach(s => {
      document.getElementById(`count-${s}`).textContent = '0';
    });
    document.getElementById('stat-findings').textContent = '0';
    document.getElementById('stat-turns').textContent = '0';
    document.getElementById('stat-agents').textContent = '0';

    document.getElementById('launch-btn').disabled = false;
    document.getElementById('system-prompt').disabled = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

window.addEventListener('DOMContentLoaded', () => new SKAIApp());
