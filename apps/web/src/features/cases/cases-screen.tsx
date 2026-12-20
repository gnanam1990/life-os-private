import { relativeTime } from '../../chat/format.js';
import { useEffect, useMemo, useState } from 'react';
import { Masked } from '../../components/ui/masked.js';

export type CaseState = 'open' | 'waiting' | 'done';

export interface CaseListItem {
  id: string;
  workspaceId: string;
  /** Shown in place of the id when the host knows the workspace's name. */
  workspaceName?: string;
  role: string;
  state: CaseState;
  title: string;
  deadline: string | null;
  updatedAt: string;
}

export function visibleCases(cases: readonly CaseListItem[], visibleWorkspaceIds: readonly string[]): CaseListItem[] {
  const allowed = new Set(visibleWorkspaceIds);
  return cases.filter((item) => allowed.has(item.workspaceId));
}

export function countsByState(cases: readonly CaseListItem[]): Partial<Record<CaseState, number>> {
  const counts: Partial<Record<CaseState, number>> = {};
  for (const item of cases) counts[item.state] = (counts[item.state] ?? 0) + 1;
  return counts;
}

interface CasesScreenProps {
  loadCases: () => Promise<readonly CaseListItem[]>;
  visibleWorkspaceIds: readonly string[];
  onOpenCase?: (caseId: string) => void;
  onArchiveCase?: (caseId: string) => void;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; cases: readonly CaseListItem[] };

function Filters({
  role,
  state,
  roles,
  onRoleChange,
  onStateChange,
}: {
  role: string;
  state: string;
  roles: readonly string[];
  onRoleChange: (role: string) => void;
  onStateChange: (state: string) => void;
}) {
  return (
    <div className="lo-toolbar">
      <label htmlFor="cases-role-filter">Role</label>
      <select id="cases-role-filter" value={role} onChange={(event) => onRoleChange(event.target.value)}>
        <option value="all">All roles</option>
        {roles.map((item) => (
          <option key={item} value={item}>{item}</option>
        ))}
      </select>
      <label htmlFor="cases-state-filter">State</label>
      <select id="cases-state-filter" value={state} onChange={(event) => onStateChange(event.target.value)}>
        <option value="all">All states</option>
        <option value="open">Open</option>
        <option value="waiting">Waiting</option>
        <option value="done">Done</option>
      </select>
    </div>
  );
}

const STATE_WORDS: Record<CaseState, string> = { open: 'Open', waiting: 'Waiting', done: 'Done' };

function CountBadges({ counts }: { counts: Partial<Record<CaseState, number>> }) {
  return (
    <div aria-label="Case counts" className="lo-counts">
      <span data-testid="count-open" className="lo-count">Open <b>{counts.open ?? 0}</b></span>
      <span data-testid="count-done" className="lo-count">Done <b>{counts.done ?? 0}</b></span>
      <span data-testid="count-waiting" className="lo-count">Waiting <b>{counts.waiting ?? 0}</b></span>
    </div>
  );
}

export function CasesScreen({ loadCases, visibleWorkspaceIds, onOpenCase, onArchiveCase }: CasesScreenProps) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [roleFilter, setRoleFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');

  useEffect(() => {
    let active = true;
    setLoadState({ status: 'loading' });
    Promise.resolve()
      .then(loadCases)
      .then((cases) => {
        if (active) setLoadState({ status: 'success', cases });
      })
      .catch(() => {
        if (active) setLoadState({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [loadCases, attempt]);

  const visible = useMemo(
    () => (loadState.status === 'success' ? visibleCases(loadState.cases, visibleWorkspaceIds) : []),
    [loadState, visibleWorkspaceIds],
  );
  const counts = useMemo(() => countsByState(visible), [visible]);
  const roles = useMemo(() => [...new Set(visible.map((item) => item.role))].sort(), [visible]);
  const filtered = visible.filter(
    (item) => (roleFilter === 'all' || item.role === roleFilter) && (stateFilter === 'all' || item.state === stateFilter),
  );
  const filtersSet = roleFilter !== 'all' || stateFilter !== 'all';

  if (loadState.status === 'loading') return <section><h1>Cases</h1><p>Loading cases</p></section>;
  if (loadState.status === 'error') {
    return (
      <section>
        <h1>Cases</h1>
        <p>Could not load your cases. Your data is still on this device.</p>
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
      </section>
    );
  }

  if (visible.length === 0) {
    return (
      <section>
        <h1>Cases</h1>
        <p>No cases yet. Add one.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Cases</h1>
      <Filters role={roleFilter} state={stateFilter} roles={roles} onRoleChange={setRoleFilter} onStateChange={setStateFilter} />
      <CountBadges counts={counts} />
      {filtered.length === 0 && filtersSet ? (
        <div>
          <p>No cases match these filters.</p>
          <button
            type="button"
            onClick={() => {
              setRoleFilter('all');
              setStateFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <table className="lo-cases-table">
          <thead>
            <tr>
              <th scope="col">Case</th>
              <th scope="col">Workspace</th>
              <th scope="col">State</th>
              <th scope="col">Deadline</th>
              <th scope="col">Last change</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td><Masked>{item.title}</Masked></td>
                <td>{item.workspaceName ?? item.workspaceId}</td>
                <td>{STATE_WORDS[item.state]}</td>
                <td>{item.deadline ?? 'No deadline'}</td>
                <td>{relativeTime(item.updatedAt)}</td>
                <td>
                  <button type="button" onClick={() => onOpenCase?.(item.id)}>Open</button>
                  <button type="button" onClick={() => onArchiveCase?.(item.id)}>Archive</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
