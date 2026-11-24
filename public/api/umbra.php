<?php
/**
 * SoraXIV — liste automatique des widgets Umbra.
 *
 * Tous les dépôts publics de Soratix dont le nom commence par "Umbra", avec leur dernière
 * release et les infos de leur README. Cache de 15 minutes (voir lib.php).
 * Pour masquer un dépôt : topic GitHub "soraxiv-hidden".
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

serve_cached_json('umbra', function (): array {
    $out = [];
    foreach (owner_repos() as $repo) {
        $name = (string) $repo['name'];
        if (stripos($name, UMBRA_PREFIX) !== 0) {
            continue;
        }

        $release = latest_release($name);
        $readme = parse_umbra_readme(raw_file($name, 'README.md') ?? '');

        $asset = null;
        foreach ((array) ($release['assets'] ?? []) as $a) {
            if (preg_match('/\.dll$/i', (string) $a['name'])) { $asset = $a; break; }
        }
        if (!$asset && !empty($release['assets'])) {
            $asset = $release['assets'][0];
        }

        $out[] = [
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
    }
    usort($out, fn($a, $b) => strcasecmp($a['Name'], $b['Name']));
    return $out;
});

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
