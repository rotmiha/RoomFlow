import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Additional guardrail for common shell commands, not a shell security boundary.
export function blockedReason(command) {
  if (/\bgit\b[^\r\n;&|]*\bpush\b[^\r\n;&|]*(?:--force(?:-with-lease|-if-includes)?\b|(?:^|\s)-[a-zA-Z]*f[a-zA-Z]*(?=\s|$)|(?:^|\s)\+\S+)/i.test(command)) {
    return 'Prisilni git push je blokiran. Uporabi običajni PR postopek.';
  }
  if (/\bgit\b[^\r\n;&|]*\breset\b[^\r\n;&|]*--hard\b/i.test(command)) {
    return 'git reset --hard je blokiran zaradi izgube neoddanih sprememb.';
  }
  if (/\brm\s+[^\r\n;&|]*(?:-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive)/i.test(command)
    || /\b(?:Remove-Item|\br[di]|del|erase)\b[^\r\n;&|]*(?:-Recurse\b|\/s\b)/i.test(command)) {
    return 'Rekurzivno brisanje je blokirano. Pripravi omejeno operacijo na preverjeni poti.';
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const event = JSON.parse(readFileSync(0, 'utf8'));
    const command = event.tool_input?.command ?? event.tool_input?.cmd ?? '';
    const reason = blockedReason(command);
    if (reason) {
      console.log(JSON.stringify({ hookSpecificOutput: {
        hookEventName: 'PreToolUse', permissionDecision: 'deny',
        permissionDecisionReason: reason,
      } }));
    }
  } catch (error) {
    console.error(`Varnostni hook ni uspel: ${error.message}`);
    process.exitCode = 2;
  }
}
