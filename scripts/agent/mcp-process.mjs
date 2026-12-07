import { spawn } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';

export function spawnMcp(args, { cli = process.env.PLAYWRIGHT_MCP_CLI } = {}) {
  if (cli) {
    return spawn(process.execPath, [cli, ...args.slice(2)], { windowsHide: true });
  }

  if (process.platform === 'win32') {
    // Run npm's JS entry point directly. Passing quoted arguments through cmd.exe
    // can deliver the literal quotes to npx (for example, '"--yes"').
    for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
      const wrapper = path.join(directory.replace(/^"|"$/g, ''), 'npx.cmd');
      if (!existsSync(wrapper)) continue;
      const npxCli = path.join(path.dirname(realpathSync(wrapper)), 'node_modules/npm/bin/npx-cli.js');
      if (existsSync(npxCli)) {
        return spawn(process.execPath, [npxCli, ...args], { windowsHide: true });
      }
    }
    throw new Error('Ni mogoče najti npm/bin/npx-cli.js. Preveri namestitev Node.js in npm v PATH.');
  }

  return spawn('npx', args);
}
