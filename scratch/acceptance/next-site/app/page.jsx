import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ProjectList from './components/ProjectList';

// Runs on the server only: reads the project list from disk at build/render time.
async function projects() {
  const file = await readFile(path.join(process.cwd(), 'data', 'projects.json'), 'utf8');
  return JSON.parse(file);
}

export default async function Home() {
  const all = await projects();
  return (
    <>
      <h1>Furniture and small objects</h1>
      <p>
        Made by hand in a shared workshop. Most pieces are one-offs; some are made to order. See the{' '}
        <a href="/about">about page</a> for commissions.
      </p>
      <ProjectList projects={all} />
    </>
  );
}
