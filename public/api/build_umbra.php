<?php
/**
 * SoraXIV — construction de la liste des widgets Umbra.
 *
 * Tous les dépôts publics de Soratix dont le nom commence par "Umbra", avec leurs releases
 * et les infos de leur README. Pour masquer un dépôt : topic GitHub "soraxiv-hidden".
 */
declare(strict_types=1);
require_once __DIR__ . '/lib.php';

const UMBRA_PREFIX = 'Umbra';
const UMBRA_ASSET = '/\.dll$/i';

/** ['items' => widgets, 'stats' => statistiques par dépôt] (avec cache). */
function umbra_data(): array
{
    return cached_build('umbra', function (): array {
        $items = [];
        $stats = [];
        foreach (owner_repos(UMBRA_PREFIX) as $repo) {
            $name = (string) $repo['name'];
            $releases = repo_releases($name);
            $release = latest_stable($releases);
            $readme = parse_umbra_readme(raw_file($name, 'README.md') ?? '');
            $asset = find_asset($release, UMBRA_ASSET) ?? ($release['assets'][0] ?? null);

            $items[] = [
                'Owner'        => OWNER,
                'Repo'         => $name,
                'Name'         => $readme['title'] ?: $name,
                'Widget'       => $readme['widget'],
                'Description'  => $repo['description'] ?? null,
                'Features'     => $readme['features'],
                'Tags'         => public_topics($repo),
                'RepoUrl'      => $repo['html_url'] ?? null,
                'Version'      => $release ? preg_replace('/^v/i', '', (string) $release['tag_name']) : null,
                'LastUpdate'   => $release['published_at'] ?? ($repo['pushed_at'] ?? null),
                'Changelog'    => $release['body'] ?? null,
                'ReleaseUrl'   => $release['html_url'] ?? null,
                'DownloadUrl'  => $asset['browser_download_url'] ?? null,
                'DownloadName' => $asset['name'] ?? null,
            ];
            $stats[$name] = release_stats($name, $releases, UMBRA_ASSET) + ['Repo' => $name];
        }
        usort($items, fn($a, $b) => strcasecmp($a['Name'], $b['Name']));
        return ['items' => $items, 'stats' => $stats];
    });
}

/** Titre (sans le préfixe "Umbra –"), nom du widget en jeu et puces de la section Fonctionnalités. */
function parse_umbra_readme(string $md): array
{
    $info = ['title' => null, 'widget' => null, 'features' => []];
    if ($md === '') {
        return $info;
    }
    $md = preg_replace('/^\xEF\xBB\xBF/', '', $md);

    if (preg_match('/^#\s+(.+)$/m', $md, $m)) {
        $info['title'] = preg_replace('/^Umbra\s*[–—:-]\s*/u', '', strip_md($m[1]));
    }
    if (preg_match('/widget\s+\*{0,2}«\s*(.+?)\s*»/u', $md, $m)) {
        $info['widget'] = $m[1];
    }

    $inSection = false;
    foreach (preg_split('/\r?\n/', $md) as $line) {
        if (preg_match('/^##\s+(.*)$/', $line, $m)) {
            $inSection = (bool) preg_match('/fonctionnalit|features/iu', $m[1]);
            continue;
        }
        if ($inSection && preg_match('/^-\s+(.+)$/', $line, $m)) {
            $info['features'][] = strip_md($m[1]);
        }
    }
    return $info;
}

function strip_md(string $s): string
{
    $s = preg_replace('/\[([^\]]+)\]\([^)]+\)/', '$1', $s);
    return trim(str_replace(['**', '__', '`'], '', $s));
}
