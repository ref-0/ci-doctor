import { HarnessMark } from '@ref0/ui/icons';

import { PromptBlock } from '../prompt-block';
import { Picker, useKeptPick } from './picker';
import {
  type Agent,
  agentNamed,
  agents,
  defaultAgent,
  type Quickstart,
  quickstarts,
} from './quickstart';

interface MarkProps {
  readonly mark: Quickstart['mark'];
}

/** An agent's mark: its harness's own, or one of ref0's icons. Hidden: its name says it. */
function Mark({ mark }: MarkProps) {
  return 'harness' in mark ? (
    <HarnessMark harness={mark.harness} />
  ) : (
    <mark.icon className="text-muted-foreground" />
  );
}

/** One agent's mark and name, in the list and in the trigger. */
export function agentName(agent: Agent) {
  const { name, mark } = quickstarts[agent];

  return (
    <>
      <Mark mark={mark} />
      {name}
    </>
  );
}

/**
 * The prompt for the visitor's coding agent, with a picker in its bar. The server and a first visit
 * show Claude Code's; a pick is kept in `localStorage`, and a return visit shows it once the page
 * hydrates.
 */
export function AgentPrompt() {
  const [agent, pick] = useKeptPick('ci-doctor.agent', defaultAgent, agentNamed);

  return (
    <PromptBlock
      prompt={quickstarts[agent].prompt}
      picker={
        <Picker
          label="Agent"
          listLabel="Agents"
          value={agent}
          options={agents}
          onPick={pick}
          named={agentName}
        />
      }
    />
  );
}
