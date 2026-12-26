import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Database,
  FileText,
  Globe,
  LockKeyhole,
  MessageSquare,
  RotateCcw,
  Smartphone,
  Workflow,
} from 'lucide-react';

type Capability = 'train' | 'serve' | 'improve';

export function LifecycleVisual({ capability }: { capability: Capability }) {
  if (capability === 'train')
    return (
      <figure className="cloud-visual">
        <figcaption>From your knowledge to your intelligence</figcaption>
        <div className="cloud-visual-flow">
          <div className="cloud-visual-inputs">
            <div>
              <FileText size={21} />
              <span>Documents</span>
            </div>
            <div>
              <Database size={21} />
              <span>Data</span>
            </div>
            <div>
              <BookOpen size={21} />
              <span>Knowledge</span>
            </div>
          </div>
          <ArrowDown className="cloud-flow-arrow" size={21} />
          <div className="cloud-visual-node cloud-permission-node">
            <LockKeyhole size={20} />
            <span>Permission &amp; budget</span>
          </div>
          <ArrowDown className="cloud-flow-arrow" size={21} />
          <div className="cloud-visual-model">
            <BrainCircuit size={32} />
            <div>
              <strong>Auto-train</strong>
              <small>Prepare · Adapt · Evaluate</small>
            </div>
          </div>
          <ArrowDown className="cloud-flow-arrow" size={21} />
          <div className="cloud-visual-node">
            <ClipboardCheck size={20} />
            <span>Review and approve</span>
          </div>
        </div>
      </figure>
    );
  if (capability === 'serve')
    return (
      <figure className="cloud-visual">
        <figcaption>One intelligence, many experiences</figcaption>
        <div className="cloud-visual-flow">
          <div className="cloud-visual-model">
            <CheckCircle2 size={32} />
            <div>
              <strong>Approved model</strong>
              <small>Versioned &amp; evaluated</small>
            </div>
          </div>
          <ArrowDown className="cloud-flow-arrow" size={21} />
          <div className="cloud-visual-node cloud-permission-node">
            <LockKeyhole size={20} />
            <span>Managed or dedicated deployment</span>
          </div>
          <ArrowDown className="cloud-flow-arrow" size={21} />
          <div className="cloud-visual-inputs">
            <div>
              <Smartphone size={23} />
              <span>Assistant</span>
            </div>
            <div>
              <Code2 size={23} />
              <span>Applications</span>
            </div>
            <div>
              <Globe size={23} />
              <span>API</span>
            </div>
          </div>
        </div>
      </figure>
    );
  return (
    <figure className="cloud-visual">
      <figcaption>A controlled continuous improvement cycle</figcaption>
      <div className="cloud-visual-flow">
        <div className="cloud-visual-inputs cloud-visual-inputs-two">
          <div>
            <MessageSquare size={22} />
            <span>Approved feedback</span>
          </div>
          <div>
            <Workflow size={22} />
            <span>New knowledge</span>
          </div>
        </div>
        <ArrowDown className="cloud-flow-arrow" size={21} />
        <div className="cloud-visual-model">
          <BrainCircuit size={32} />
          <div>
            <strong>Candidate update</strong>
            <small>Adapt &amp; evaluate</small>
          </div>
        </div>
        <ArrowDown className="cloud-flow-arrow" size={21} />
        <div className="cloud-visual-inputs cloud-visual-inputs-two cloud-visual-outcomes">
          <div>
            <CheckCircle2 size={22} />
            <span>Approve release</span>
          </div>
          <div>
            <RotateCcw size={22} />
            <span>Retain prior model</span>
          </div>
        </div>
        <div className="cloud-repeat">
          <ArrowRight size={17} /> Continue with approved changes
        </div>
      </div>
    </figure>
  );
}
