import { constants } from 'node:fs';
import { open, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { loadProjects } from './project-registry.js';

function toolError(text) {
  return { isError: true, content: [{ type: 'text', text }] };
}

async function readContextFile(directory, file) {
  const path = join(directory, file);
  if (await realpath(path) !== path) {
    throw new Error('Context paths must be canonical.');
  }

  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stats = await handle.stat();
    // Verify the opened file, including any change to parent paths since realpath().
    if (!stats.isFile() || stats.nlink !== 1 || await realpath(`/proc/self/fd/${handle.fd}`) !== path) {
      throw new Error('Context must be a regular file inside its project.');
    }
    return { type: 'text', text: await handle.readFile('utf8') };
  } finally {
    await handle.close();
  }
}

export function registerProjectTools(server) {
  server.registerTool(
    'list_projects',
    {
      description: 'List active projects available for reading and their IDs.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const projects = await loadProjects();
        const list = Array.from(projects.values())
          .filter(project => project.active && project.permissions.read)
          .map(({ id, name, description }) => ({ id, name, description }));
        return { content: [{ type: 'text', text: JSON.stringify(list) }] };
      } catch {
        return toolError('Could not load the project registry.');
      }
    },
  );

  server.registerTool(
    'get_project_context',
    {
      description: 'Read the configured context files for a project. Use list_projects to find project IDs.',
      inputSchema: { project_id: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ project_id }) => {
      let projects;
      try {
        projects = await loadProjects();
      } catch {
        return toolError('Could not load the project registry.');
      }

      const project = projects.get(project_id);
      if (!project?.active || !project.permissions.read) {
        return toolError('Project is unavailable. Use list_projects to find readable project IDs.');
      }
      if (project.contextFiles.length === 0) {
        return toolError('No context files are configured for this project.');
      }

      try {
        const content = [];
        for (const file of project.contextFiles) {
          content.push(await readContextFile(project.directory, file));
        }
        return { content };
      } catch {
        return toolError('Could not read the configured project context.');
      }
    },
  );
}
