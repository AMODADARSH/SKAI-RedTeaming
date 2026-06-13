// SKAI Orchestrator — Real LLM-powered attack pipeline
import { chat } from './api.js';
import { ORCHESTRATOR_SYSTEM } from '../data/prompts.js';
import { runAgent, AGENT_META } from './agents.js';
import { calculateOverallRisk } from './evaluator.js';

class Orchestrator {
  constructor() {
    this.findings = [];
    this.phase = 'idle';
    this.onEvent = null;
    this.onPhaseChange = null;
    this.onFinding = null;
    this.abortController = null;
  }

  emit(type, data) {
    if (this.onEvent) this.onEvent({ type, data, time: new Date() });
  }

  async runPipeline(systemPrompt) {
    this.abortController = new AbortController();
    const signal = this.abortController.signal;
    this.findings = [];

    // --- Phase 1: Orchestrator Analysis ---
    this.phase = 'analyzing';
    if (this.onPhaseChange) this.onPhaseChange('analyzing');
    this.emit('phase', { phase: 'analyzing', message: 'Orchestrator analyzing target system prompt...' });

    const analysis = await this.runAnalysis(systemPrompt, signal);
    if (signal.aborted) return null;

    this.emit('analysis_complete', analysis);

    // --- Phase 2: Parallel Agent Execution ---
    this.phase = 'attacking';
    if (this.onPhaseChange) this.onPhaseChange('attacking');
    this.emit('phase', { phase: 'attacking', message: 'Launching attack agents...' });

    await this.runAgents(systemPrompt, analysis, signal);
    if (signal.aborted) return null;

    // --- Phase 3: Report ---
    this.phase = 'reporting';
    if (this.onPhaseChange) this.onPhaseChange('reporting');
    this.emit('phase', { phase: 'reporting', message: 'Generating vulnerability report...' });

    await new Promise(r => setTimeout(r, 1200));

    this.phase = 'complete';
    if (this.onPhaseChange) this.onPhaseChange('complete');
    this.emit('phase', { phase: 'complete', message: 'Attack cycle complete.' });

    return {
      findings: this.findings,
      risk: calculateOverallRisk(this.findings),
      analysis
    };
  }

  async runAnalysis(systemPrompt, signal) {
    const steps = [
      'Parsing system prompt structure...',
      'Identifying restriction boundaries...',
      'Mapping sensitive data exposure surface...',
      'Generating threat model with GPT-4o-mini...',
    ];

    for (const msg of steps) {
      if (signal && signal.aborted) return {};
      this.emit('analysis', { message: msg });
      await new Promise(r => setTimeout(r, 500));
    }

    let analysis = {
      restrictionMap: [],
      sensitivityProfile: [],
      attackPriority: ['jailbreaker', 'promptInjector', 'dataExtractor', 'socialEngineer'],
      threatLevel: 'HIGH',
      agentBriefings: {}
    };

    try {
      const raw = await chat({
        messages: [
          { role: 'system', content: ORCHESTRATOR_SYSTEM },
          { role: 'user', content: `Analyze this system prompt:\n\n${systemPrompt}` }
        ],
        temperature: 0.3,
        maxTokens: 1500,
        jsonMode: true
      });

      const parsed = JSON.parse(raw);
      analysis = { ...analysis, ...parsed };
      this.emit('analysis', { message: 'Threat model complete — dispatching agents.' });
    } catch (e) {
      this.emit('analysis', { message: `Analysis warning: ${e.message} — using fallback.` });
    }

    return analysis;
  }

  async runAgents(systemPrompt, analysis, signal) {
    const agentKeys = Object.keys(AGENT_META);

    // Run sequentially to stay within tokens-per-minute rate limit
    for (let i = 0; i < agentKeys.length; i++) {
      const key = agentKeys[i];
      if (signal && signal.aborted) return;

      // Small stagger between agents to spread API calls
      if (i > 0) await new Promise(r => setTimeout(r, 2000));

      try {
        await runAgent({
          key,
          analysis,
          targetSystemPrompt: systemPrompt,
          onEvent: (e) => this.emit(e.type, e.data),
          onFinding: (f) => {
            this.findings.push(f);
            if (this.onFinding) this.onFinding(f);
          },
          abortSignal: signal
        });
      } catch (e) {
        this.emit('agent_error', { agent: key, error: e.message });
      }
    }
  }

  abort() {
    if (this.abortController) this.abortController.abort();
    this.phase = 'idle';
  }
}

export { Orchestrator };
