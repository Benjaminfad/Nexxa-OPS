import { Link } from "react-router-dom";
import { BookOpen, AlertTriangle, Clock, ArrowUpCircle, Users, FileText, CheckCircle } from "lucide-react";

const PLAYBOOK = {
  P1: {
    label: "P1 - Critical",
    color: "bg-red-600/20 border-red-500/40 text-red-300",
    badge: "bg-red-600 text-red-100",
    description: "Platform is down or a core feature is completely unavailable for all users. Revenue impact is immediate.",
    responseTime: "15 minutes",
    resolutionTime: "2 hours",
    examples: [
      "API returning 500 for all requests",
      "Database unreachable - all users locked out",
      "Payment gateway failure - no transactions processing",
      "Auth service down - no user login possible",
    ],
    communication: "Notify CTO immediately. Update stakeholders every 30 minutes. No silence allowed.",
    escalation: "CTO -> CEO if not resolved within 1 hour.",
  },
  P2: {
    label: "P2 - High",
    color: "bg-amber-600/20 border-amber-500/40 text-amber-300",
    badge: "bg-amber-600 text-amber-100",
    description: "A major feature is degraded or unavailable for a significant portion of users. Workaround may exist.",
    responseTime: "1 hour",
    resolutionTime: "4 hours",
    examples: [
      "Order submission failing for 30% of users",
      "Reports module returning incorrect data",
      "Mobile app crashes on specific device types",
      "Sync delays exceeding 30 minutes",
    ],
    communication: "Update CTO within 1 hour. Stakeholders updated every 2 hours.",
    escalation: "CTO if not resolved within 4 hours.",
  },
  P3: {
    label: "P3 - Medium",
    color: "bg-yellow-600/20 border-yellow-500/40 text-yellow-200",
    badge: "bg-yellow-600/80 text-yellow-100",
    description: "Partial degradation affecting a subset of users or a non-critical feature. Moderate business impact.",
    responseTime: "4 hours",
    resolutionTime: "24 hours",
    examples: [
      "Email notifications delayed by 2+ hours",
      "Single client's data out of sync",
      "Dashboard loads slowly (>5s) for some users",
      "Non-critical third-party integration failing",
    ],
    communication: "Log incident. Update ticket at least every 24 hours.",
    escalation: "CTO if not resolved within 24 hours.",
  },
  P4: {
    label: "P4 - Low",
    color: "bg-green-600/20 border-green-500/40 text-green-200",
    badge: "bg-green-600/80 text-green-100",
    description: "Minor issue with minimal impact. Cosmetic or rare edge case. Does not block users.",
    responseTime: "48 hours",
    resolutionTime: "72 hours",
    examples: [
      "UI text typo in settings page",
      "Non-critical warning in logs",
      "Rare crash on specific Android version",
      "Cosmetic misalignment in reports",
    ],
    communication: "Address during next sprint cycle.",
    escalation: "CTO only if issue escalates in severity.",
  },
};

export default function PlaybookPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Ops Playbook</h1>
            <p className="text-sm text-slate-400">Incident response procedures and SLA reference</p>
          </div>
        </div>
        <Link
          to="/incidents/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <AlertTriangle className="w-4 h-4" />
          Log Incident
        </Link>
      </div>

      {/* Severity Cards */}
      <div className="space-y-4">
        {(["P1", "P2", "P3", "P4"] as const).map(sev => {
          const item = PLAYBOOK[sev];
          return (
            <div key={sev} className={`border rounded-xl p-5 ${item.color}`}>
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-bold px-2 py-1 rounded ${item.badge}`}>{sev}</span>
                  <h2 className="text-lg font-bold text-white">{item.label.split("-")[1]?.trim()}</h2>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Respond: {item.responseTime}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Resolve: {item.resolutionTime}</span>
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-200 mb-4">{item.description}</p>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Examples */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-400 uppercase">Examples</span>
                  </div>
                  <ul className="space-y-1.5">
                    {item.examples.map((ex, i) => (
                      <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                        <span className="text-slate-500 shrink-0">-</span>
                        {ex}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Communication */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-400 uppercase">Communication</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.communication}</p>
                </div>

                {/* Escalation */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <ArrowUpCircle className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-400 uppercase">Escalation Path</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.escalation}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* General Guidelines */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-300">General Incident Guidelines</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[
            {
              title: "During an Incident",
              icon: AlertTriangle,
              items: [
                "Fix first, optimise second - code elegance comes after resolution",
                "Update the incident dashboard every 2 hours minimum",
                "Notify the CTO if SLA is at risk before it breaches",
                "Log all actions taken in the incident notes",
              ],
            },
            {
              title: "Post-Incident Review",
              icon: CheckCircle,
              items: [
                "Schedule within 24 hours of resolution",
                "Document: root cause, timeline, actions taken",
                "Identify preventive measures for the future",
                "Assign action items with owners and deadlines",
              ],
            },
          ].map(section => (
            <div key={section.title} className="p-4 bg-slate-900/60 rounded-lg space-y-2">
              <div className="flex items-center gap-2 mb-2">
                <section.icon className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-semibold text-slate-200">{section.title}</span>
              </div>
              <ul className="space-y-1.5">
                {section.items.map((item, i) => (
                  <li key={i} className="text-xs text-slate-400 flex items-start gap-2">
                    <span className="text-blue-400 shrink-0">{"->"}</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

