import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const CONNECTOR_ID = '6a33e372bd0d3752be28d697';

async function ghFetch(url, accessToken) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'Base44App' }
  });
  return res.json();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { accessToken } = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);

    const [profile, repos] = await Promise.all([
      ghFetch('https://api.github.com/user', accessToken),
      ghFetch('https://api.github.com/user/repos?sort=updated&per_page=50&type=owner', accessToken),
    ]);

    const activeRepos = Array.isArray(repos)
      ? repos.filter(r => !r.archived && !r.fork)
      : [];

    // Fetch open PRs for each active repo in parallel (cap at 20 repos to stay fast)
    const reposToCheck = activeRepos.slice(0, 20);
    const prResults = await Promise.all(
      reposToCheck.map(repo =>
        ghFetch(
          `https://api.github.com/repos/${repo.full_name}/pulls?state=open&per_page=50`,
          accessToken
        ).then(prs => Array.isArray(prs) ? prs.map(pr => ({ ...pr, repo_name: repo.name, repo_full_name: repo.full_name })) : [])
      )
    );

    const openPRs = prResults.flat();

    return Response.json({ profile, repos: activeRepos, openPRs });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});