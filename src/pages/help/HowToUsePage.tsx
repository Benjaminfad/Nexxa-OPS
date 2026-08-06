import { Link } from "react-router-dom";
import { BookOpenCheck, ClipboardList, ShieldCheck, Sparkles, Target, Workflow } from "lucide-react";

const STEPS = [
  {
    title: "Start on Dashboard",
    body: "Use Dashboard to spot active risk quickly: open incidents, average MTTR, and SLA trend.",
  },
  {
    title: "Open Incidents or Requests",
    body: "Use Incidents for operational failures and Requests for service work, then filter by status or search by owner, module, and description.",
  },
  {
    title: "Take Action in Detail View",
    body: "Add notes, escalate if needed, notify client, and mark as resolved once the issue is contained.",
  },
  {
    title: "Review Analytics",
    body: "Validate response quality using MTTR and SLA metrics after incidents are resolved.",
  },
];

const TEST_SCENARIO = [
  "Create a P1 incident: 'Payment API down for all users'. Set module as Payments and owner as yourself.",
  "Open the incident detail, add investigation notes, and escalate with a short reason.",
  "Mark the client as notified and send a notification (if Zo token is configured).",
  "Resolve the incident and add a final summary note with root cause and fix.",
  "Go to Analytics and confirm the incident impacts MTTR/SLA summaries.",
];

export default function HowToUsePage() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-700/50 bg-gradient-to-r from-blue-950/40 via-slate-900 to-cyan-950/30 p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">How To Use Nectar ICL</h1>
            <p className="text-slate-300 text-sm mt-1">
              A practical operator guide for incident triage, escalation, client comms, and post-incident review.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {STEPS.map((step, index) => (
          <div key={step.title} className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 text-xs font-bold items-center justify-center">
                {index + 1}
              </span>
              <h2 className="text-sm font-semibold text-slate-100">{step.title}</h2>
            </div>
            <p className="text-sm text-slate-300">{step.body}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Target className="w-4 h-4 text-emerald-300" />
          <h2 className="text-sm font-semibold text-emerald-200">Hands-On Test Scenario</h2>
        </div>
        <ol className="space-y-2">
          {TEST_SCENARIO.map((item, index) => (
            <li key={item} className="text-sm text-slate-300 flex items-start gap-2">
              <span className="text-emerald-300 font-semibold shrink-0">{index + 1}.</span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
          <div className="flex items-center gap-2 mb-2 text-blue-300">
            <Workflow className="w-4 h-4" />
            <p className="text-xs font-semibold uppercase tracking-wide">Primary Flow</p>
          </div>
          <p className="text-sm text-slate-300">{"Dashboard -> Incidents or Requests -> Detail Actions"}</p>
        </div>
        <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
          <div className="flex items-center gap-2 mb-2 text-amber-300">
            <ClipboardList className="w-4 h-4" />
            <p className="text-xs font-semibold uppercase tracking-wide">Playbook Use</p>
          </div>
          <p className="text-sm text-slate-300">Use Playbook whenever severity is unclear before logging incidents.</p>
        </div>
        <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
          <div className="flex items-center gap-2 mb-2 text-emerald-300">
            <ShieldCheck className="w-4 h-4" />
            <p className="text-xs font-semibold uppercase tracking-wide">Good Practice</p>
          </div>
          <p className="text-sm text-slate-300">Update notes frequently and avoid closing incidents without root cause notes.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/incidents/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          Run The Scenario
        </Link>
        <Link
          to="/playbook"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-600 hover:border-slate-500 text-slate-200 text-sm font-medium transition-colors"
        >
          Open Playbook
        </Link>
      </div>
    </div>
  );
}
