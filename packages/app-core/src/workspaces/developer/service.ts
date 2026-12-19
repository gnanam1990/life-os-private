// Developer and research (plan §21 #17): read-only local repositories, and an
// explicit capture of a proposal before the owner's verdict, labelled manual.

export interface ProposalCapture {
  proposalText: string;
  capturedAt: string;
  label: 'manual';
  verdict: 'accept' | 'change' | 'reject' | 'defer' | null;
}

// A proposal is sealed before the verdict so the first choice and the final
// choice are kept separately.
export function captureProposal(text: string, at: string): ProposalCapture {
  return { proposalText: text, capturedAt: at, label: 'manual', verdict: null };
}

export function recordVerdict(capture: ProposalCapture, verdict: NonNullable<ProposalCapture['verdict']>): ProposalCapture {
  return { ...capture, verdict };
}

export function developerClosure(verdictRecorded: boolean, outcomeChecked: boolean): 'open' | 'closed' {
  return verdictRecorded && outcomeChecked ? 'closed' : 'open';
}

export function repoWriteAvailable(): boolean {
  return false;
}
