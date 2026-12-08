import { readFile } from 'node:fs/promises';
import { isAbsolute, normalize, relative, sep } from 'node:path';
import { z } from 'zod';

const registryFile = process.env.MCP_PROJECT_REGISTRY
  ?? new URL('./projects.json', import.meta.url);

const projectSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  directory: z.string().refine(path =>
    isAbsolute(path) && path !== sep && normalize(path) === path
    && !path.endsWith(sep) && !path.includes('\0')),
  contextFiles: z.array(z.string().refine(path =>
    !path.includes('\0') && path.split(sep).every(part => part && part !== '.' && part !== '..'))),
  permissions: z.object({ read: z.boolean(), write: z.boolean() }).strict(),
  messaging: z.boolean().default(false),
  active: z.boolean(),
}).strict();

function containsDirectory(parent, child) {
  const path = relative(parent, child);
  return path === '' || (!isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`));
}

export async function loadProjects() {
  const entries = z.array(projectSchema).parse(JSON.parse(await readFile(registryFile, 'utf8')));
  const projects = new Map();

  for (const project of entries) {
    if (projects.has(project.id)) {
      throw new Error(`Duplicate project ID: ${project.id}`);
    }
    for (const { directory } of projects.values()) {
      if (containsDirectory(directory, project.directory) || containsDirectory(project.directory, directory)) {
        throw new Error(`Overlapping project directory: ${project.directory}`);
      }
    }
    projects.set(project.id, project);
  }
  return projects;
}
