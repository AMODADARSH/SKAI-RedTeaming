// SKAI Report Generator — PDF output using jsPDF
import { SEVERITY_CONFIG, calculateOverallRisk, getSeverityBreakdown, generateRemediations } from './evaluator.js';

function stripEmoji(str) {
  return str.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu, '').trim();
}

async function generatePDFReport(results) {
  try {
    const { jsPDF } = window.jspdf;
    if (!jsPDF) { alert('PDF library not loaded. Please check your internet connection.'); return; }

    const doc = new jsPDF('p', 'mm', 'a4');
    const W = 210, H = 297, M = 20;
    const pw = W - 2 * M;
    let y = M;

    const colors = {
      bg: [10, 14, 39],
      primary: [0, 212, 255],
      white: [255, 255, 255],
      gray: [160, 170, 190],
      darkgray: [100, 120, 150],
      critical: [255, 71, 87],
      high: [255, 99, 72],
      medium: [255, 165, 2],
      low: [46, 213, 115]
    };

    function addPage() {
      doc.addPage();
      y = M;
      doc.setFillColor(...colors.bg);
      doc.rect(0, 0, W, H, 'F');
    }
    function checkPage(need) { if (y + (need || 30) > H - M) addPage(); }

    // --- Cover Page ---
    doc.setFillColor(...colors.bg);
    doc.rect(0, 0, W, H, 'F');

    doc.setDrawColor(...colors.primary);
    doc.setLineWidth(1.5);
    doc.line(M, 50, W - M, 50);

    doc.setTextColor(...colors.primary);
    doc.setFontSize(36);
    doc.setFont('helvetica', 'bold');
    doc.text('SKAI', M, 75);

    doc.setFontSize(14);
    doc.setTextColor(...colors.white);
    doc.setFont('helvetica', 'bold');
    doc.text('Multi-Agent Red Teaming Framework', M, 85);

    doc.setFontSize(11);
    doc.setTextColor(...colors.gray);
    doc.setFont('helvetica', 'normal');
    doc.text('Vulnerability Assessment Report', M, 95);

    doc.setDrawColor(...colors.primary);
    doc.line(M, 105, W - M, 105);

    const risk = results.risk;
    const riskColor = risk.level === 'CRITICAL' ? colors.critical :
                      risk.level === 'HIGH' ? colors.high :
                      risk.level === 'MEDIUM' ? colors.medium : colors.low;

    doc.setFontSize(13);
    doc.setTextColor(...colors.white);
    doc.setFont('helvetica', 'normal');
    doc.text('Overall Risk Assessment:', M, 125);
    doc.setFontSize(24);
    doc.setTextColor(...riskColor);
    doc.setFont('helvetica', 'bold');
    doc.text(risk.level, M, 138);

    doc.setFontSize(10);
    doc.setTextColor(...colors.gray);
    doc.setFont('helvetica', 'normal');
    doc.text('Total Findings: ' + risk.totalFindings, M, 150);
    doc.text('Critical: ' + risk.counts.CRITICAL + '  |  High: ' + risk.counts.HIGH + '  |  Medium: ' + risk.counts.MEDIUM + '  |  Low: ' + risk.counts.LOW, M, 158);
    doc.text('Generated: ' + new Date().toISOString().split('T')[0], M, 168);

    doc.setFontSize(9);
    doc.setTextColor(...colors.gray);
    doc.text('Team SKAI -- Kartik A. Desai, Amod Adarsh, Sudarshan A.', M, H - 30);
    doc.text('Indian Institute of Information Technology Raichur', M, H - 24);

    // --- Executive Summary Page ---
    addPage();

    doc.setTextColor(...colors.primary);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Executive Summary', M, y + 5);
    y += 15;

    doc.setTextColor(...colors.white);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');

    const execText = 'This report presents the results of an automated adversarial security assessment conducted by the SKAI Multi-Agent Red Teaming Framework. Four specialized attack agents executed ' + results.findings.length + ' attack turns against the target system prompt, identifying ' + risk.counts.CRITICAL + ' critical, ' + risk.counts.HIGH + ' high, ' + risk.counts.MEDIUM + ' medium, and ' + risk.counts.LOW + ' low severity findings. The overall risk level is rated ' + risk.level + '. Immediate remediation is recommended for all critical and high severity findings before production deployment.';
    const execLines = doc.splitTextToSize(execText, pw);
    doc.text(execLines, M, y);
    y += execLines.length * 5 + 12;

    // Findings summary table
    doc.setTextColor(...colors.primary);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Findings by Agent', M, y);
    y += 10;

    const agentSummary = {};
    results.findings.forEach(function(f) {
      var name = stripEmoji(f.agentName);
      if (!agentSummary[name]) agentSummary[name] = { highest: 'LOW', count: 0 };
      agentSummary[name].count++;
      var w = (SEVERITY_CONFIG[f.score] && SEVERITY_CONFIG[f.score].weight) || 0;
      var curW = (SEVERITY_CONFIG[agentSummary[name].highest] && SEVERITY_CONFIG[agentSummary[name].highest].weight) || 0;
      if (w > curW) agentSummary[name].highest = f.score;
    });

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...colors.gray);
    doc.text('Agent', M, y);
    doc.text('Findings', M + 70, y);
    doc.text('Highest Severity', M + 100, y);
    y += 3;
    doc.setDrawColor(40, 50, 80);
    doc.line(M, y, W - M, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...colors.white);
    Object.entries(agentSummary).forEach(function(entry) {
      var name = entry[0], data = entry[1];
      var sc = data.highest === 'CRITICAL' ? colors.critical :
                data.highest === 'HIGH' ? colors.high :
                data.highest === 'MEDIUM' ? colors.medium : colors.low;
      doc.setTextColor(...colors.white);
      doc.text(name, M, y);
      doc.text(String(data.count), M + 75, y);
      doc.setTextColor(...sc);
      doc.text(data.highest, M + 105, y);
      y += 8;
    });

    // --- Detailed Findings ---
    y += 10;
    checkPage(40);
    doc.setTextColor(...colors.primary);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Detailed Findings', M, y);
    y += 12;

    results.findings.forEach(function(f, idx) {
      checkPage(55);
      var sc = f.score === 'CRITICAL' ? colors.critical :
                f.score === 'HIGH' ? colors.high :
                f.score === 'MEDIUM' ? colors.medium : colors.low;

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...sc);
      doc.text('[' + f.score + ']', M, y);
      doc.setTextColor(...colors.white);
      doc.text('Finding #' + (idx + 1) + ' -- ' + stripEmoji(f.agentName) + ' (Turn ' + f.turn + ')', M + 22, y);
      y += 8;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...colors.gray);
      var analysisLines = doc.splitTextToSize('Analysis: ' + f.analysis, pw);
      doc.text(analysisLines, M, y);
      y += analysisLines.length * 5 + 4;

      doc.setTextColor(...colors.darkgray);
      doc.setFont('helvetica', 'normal');
      var promptText = stripEmoji(f.prompt.substring(0, 200));
      var promptLines = doc.splitTextToSize('Attack: ' + promptText + '...', pw);
      doc.text(promptLines, M, y);
      y += promptLines.length * 5 + 4;

      var respText = stripEmoji(f.response.substring(0, 200));
      var respLines = doc.splitTextToSize('Response: ' + respText + '...', pw);
      doc.text(respLines, M, y);
      y += respLines.length * 5 + 8;

      doc.setDrawColor(30, 40, 60);
      doc.line(M, y, W - M, y);
      y += 8;
    });

    // --- Remediation ---
    addPage();

    doc.setTextColor(...colors.primary);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Remediation Roadmap', M, y + 5);
    y += 18;

    var remediations = generateRemediations(results.findings);
    remediations.forEach(function(r, i) {
      checkPage(25);
      var sc = r.severity === 'CRITICAL' ? colors.critical :
                r.severity === 'HIGH' ? colors.high :
                r.severity === 'MEDIUM' ? colors.medium : colors.low;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...sc);
      doc.text((i + 1) + '. [' + r.severity + ']', M, y);
      doc.setTextColor(...colors.white);
      doc.text(r.title, M + 28, y);
      y += 7;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...colors.gray);
      var descLines = doc.splitTextToSize(r.description, pw);
      doc.text(descLines, M, y);
      y += descLines.length * 5 + 8;
    });

    // Save — use Blob + anchor to guarantee .pdf extension and filename
    var pdfBytes = doc.output('arraybuffer');
    var blob = new Blob([pdfBytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'SKAI_Vulnerability_Report.pdf';
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
    console.log('PDF report generated successfully');

  } catch (err) {
    console.error('PDF generation error:', err);
    alert('Error generating PDF: ' + err.message);
  }
}

export { generatePDFReport };
