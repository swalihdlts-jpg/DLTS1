import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Github, Star, GitFork, Lock, Globe, ExternalLink, LogOut, RefreshCw, GitPullRequest, User, Clock } from 'lucide-react';
import moment from 'moment';

const CONNECTOR_ID = '6a33e372bd0d3752be28d697';

const TABS = [
  { id: 'repos', label: 'Repositories' },
  { id: 'prs', label: 'Open Pull Requests' },
];

export default function GitHubProjects() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [repos, setRepos] = useState([]);
  const [openPRs, setOpenPRs] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [activeTab, setActiveTab] = useState('repos');

  const fetchData = async () => {
    setFetching(true);
    try {
      const res = await base44.functions.invoke('getGithubData', {});
      setProfile(res.data.profile);
      setRepos(res.data.repos || []);
      setOpenPRs(res.data.openPRs || []);
      setConnected(true);
    } catch {
      setConnected(false);
      setProfile(null);
      setRepos([]);
      setOpenPRs([]);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    base44.auth.isAuthenticated().then(async (authed) => {
      if (authed) {
        const me = await base44.auth.me();
        setUser(me);
        await fetchData();
      }
      setLoading(false);
    });
  }, []);

  const handleConnect = async () => {
    const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
    const popup = window.open(url, '_blank');
    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        fetchData();
      }
    }, 500);
  };

  const handleDisconnect = async () => {
    await base44.connectors.disconnectAppUser(CONNECTOR_ID);
    setConnected(false);
    setProfile(null);
    setRepos([]);
    setOpenPRs([]);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Github className="w-12 h-12 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">Please log in to connect GitHub.</p>
          <Button onClick={() => base44.auth.redirectToLogin()}>Log In</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Github className="w-7 h-7 text-foreground" />
          <h1 className="text-2xl font-bold text-foreground">GitHub Projects</h1>
        </div>
        <div className="flex items-center gap-2">
          {connected && (
            <>
              <Button variant="outline" size="sm" onClick={fetchData} disabled={fetching}>
                <RefreshCw className={`w-4 h-4 ${fetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button variant="outline" size="sm" onClick={handleDisconnect} className="text-red-400 border-red-400/30 hover:bg-red-500/10">
                <LogOut className="w-4 h-4 mr-1" /> Disconnect
              </Button>
            </>
          )}
          {!connected && (
            <Button onClick={handleConnect} className="gap-2">
              <Github className="w-4 h-4" /> Connect GitHub
            </Button>
          )}
        </div>
      </div>

      {!connected ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <Github className="w-16 h-16 text-muted-foreground/40" />
          <h2 className="text-xl font-semibold text-foreground">Connect your GitHub account</h2>
          <p className="text-muted-foreground text-sm text-center max-w-sm">
            Connect your GitHub account to view your repositories and pull requests.
          </p>
          <Button size="lg" onClick={handleConnect} className="gap-2 mt-2">
            <Github className="w-5 h-5" /> Connect GitHub
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Profile card */}
          {profile && (
            <div className="rounded-xl border border-border bg-card p-5 flex items-center gap-4">
              <img src={profile.avatar_url} alt={profile.login} className="w-14 h-14 rounded-full border border-border" />
              <div className="flex-1 min-w-0">
                <p className="text-base font-bold text-foreground">{profile.name || profile.login}</p>
                <p className="text-sm text-muted-foreground">@{profile.login}</p>
                {profile.bio && <p className="text-xs text-muted-foreground mt-0.5 truncate">{profile.bio}</p>}
              </div>
              <div className="hidden sm:flex gap-5 text-center">
                <div><p className="text-base font-bold text-foreground">{profile.public_repos}</p><p className="text-xs text-muted-foreground">Repos</p></div>
                <div><p className="text-base font-bold text-foreground">{profile.followers}</p><p className="text-xs text-muted-foreground">Followers</p></div>
                <div><p className="text-base font-bold text-foreground">{openPRs.length}</p><p className="text-xs text-muted-foreground">Open PRs</p></div>
              </div>
              <a href={profile.html_url} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 border-b border-border">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === tab.id
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
                {tab.id === 'prs' && openPRs.length > 0 && (
                  <span className="ml-2 text-[10px] font-bold bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">
                    {openPRs.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {fetching ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {/* Repositories tab */}
              {activeTab === 'repos' && (
                <div>
                  <p className="text-xs text-muted-foreground mb-3">{repos.length} active repositories (non-archived, non-fork)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {repos.map(repo => (
                      <a
                        key={repo.id}
                        href={repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-border bg-card p-4 hover:border-primary/40 transition-all group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {repo.private
                              ? <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              : <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            <span className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                              {repo.name}
                            </span>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {repo.description && (
                          <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{repo.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                          {repo.language && (
                            <span className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-primary inline-block" />
                              {repo.language}
                            </span>
                          )}
                          <span className="flex items-center gap-1"><Star className="w-3 h-3" /> {repo.stargazers_count}</span>
                          <span className="flex items-center gap-1"><GitFork className="w-3 h-3" /> {repo.forks_count}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Open PRs tab */}
              {activeTab === 'prs' && (
                <div>
                  {openPRs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <GitPullRequest className="w-10 h-10 text-muted-foreground/30 mb-3" />
                      <p className="text-muted-foreground text-sm">No open pull requests found across your active repositories.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {openPRs.map(pr => (
                        <a
                          key={`${pr.repo_full_name}-${pr.number}`}
                          href={pr.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 hover:border-primary/40 transition-all group"
                        >
                          <GitPullRequest className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-mono text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded shrink-0">
                                {pr.repo_name}#{pr.number}
                              </span>
                              <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                {pr.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <User className="w-3 h-3" /> {pr.user?.login}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {moment(pr.created_at).fromNow()}
                              </span>
                              {pr.labels?.length > 0 && pr.labels.map(label => (
                                <span key={label.id} className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                  style={{ background: `#${label.color}22`, color: `#${label.color}`, border: `1px solid #${label.color}44` }}>
                                  {label.name}
                                </span>
                              ))}
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity mt-0.5" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}