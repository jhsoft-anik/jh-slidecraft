import { APP, APP_VERSION } from '@/config/app';
import { getJson } from './http';

/**
 * GitHub release shape returned by the Releases API.
 */
interface GitHubRelease {
  tag_name: string;
  name: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string;
  html_url: string;
  assets: Array<{
    name: string;
    browser_download_url: string;
    size: number;
  }>;
}

interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string | null;
  releaseNotes: string | null;
  apkUrl: string | null;
  error: string | null;
}

/**
 * Parse a SemVer string into comparable components.
 * Returns null if the string is not a valid semver.
 */
function parseSemVer(version: string): { major: number; minor: number; patch: number } | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-.+)?$/.exec(version);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

/**
 * Compare two semver versions. Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
function compareSemVer(a: string, b: string): number {
  const va = parseSemVer(a);
  const vb = parseSemVer(b);
  if (!va || !vb) return 0;
  if (va.major !== vb.major) return va.major > vb.major ? 1 : -1;
  if (va.minor !== vb.minor) return va.minor > vb.minor ? 1 : -1;
  if (va.patch !== vb.patch) return va.patch > vb.patch ? 1 : -1;
  return 0;
}

/**
 * Find the APK asset URL from a GitHub release.
 */
function findApkAsset(release: GitHubRelease): string | null {
  const apkAsset = release.assets.find((asset) => asset.name.endsWith('.apk'));
  return apkAsset ? apkAsset.browser_download_url : null;
}

/**
 * Check GitHub for a newer release than the current APP_VERSION.
 * Silently swallows network errors so the app never crashes on update checks.
 */
export async function checkForUpdates(): Promise<UpdateCheckResult> {
  const currentVersion = APP_VERSION;

  // Owner/repo are derived from APP.repoUrl in src/config/app.ts.
  const repoPath = new URL(APP.repoUrl).pathname.split('/').filter(Boolean);
  const owner = repoPath[0] ?? 'jhsoftcorporation';
  const repo = repoPath[1] ?? 'jh-slidecraft';
  const releasesUrl = `https://api.github.com/repos/${owner}/${repo}/releases/latest`;

  try {
    const response = await getJson<GitHubRelease>(
      releasesUrl,
      { Accept: 'application/vnd.github+json' },
      10_000,
    );

    if (response.status !== 200 || !response.data) {
      return {
        hasUpdate: false,
        currentVersion,
        latestVersion: null,
        releaseNotes: null,
        apkUrl: null,
        error: `GitHub API returned ${response.status}`,
      };
    }

    const release = response.data;
    const latestVersion = release.tag_name.replace(/^v/, '');
    const isNewer = compareSemVer(latestVersion, currentVersion) > 0;
    const apkUrl = isNewer ? findApkAsset(release) : null;

    return {
      hasUpdate: isNewer,
      currentVersion,
      latestVersion: isNewer ? latestVersion : null,
      releaseNotes: isNewer ? release.body ?? null : null,
      apkUrl,
      error: null,
    };
  } catch (error) {
    return {
      hasUpdate: false,
      currentVersion,
      latestVersion: null,
      releaseNotes: null,
      apkUrl: null,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
