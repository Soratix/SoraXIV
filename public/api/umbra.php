<?php
/**
 * SoraXIV — liste automatique des widgets Umbra.
 *
 * Interroge GitHub : tous les dépôts publics de OWNER dont le nom commence par PREFIX
 * (hors forks et dépôts archivés), leur dernière release et leur README.
 * Le résultat est gardé en cache CACHE_TTL secondes ; si GitHub ne répond pas,
 * la dernière version en cache est renvoyée.
 *
 * Pour masquer un dépôt : ajoutez-lui le topic GitHub "soraxiv-hidden".
 * Jeton GitHub facultatif (conseillé sur un hébergement mutualisé) : voir config.example.php.
 */
declare(strict_types=1);

const OWNER = 'Soratix';
const PREFIX = 'Umbra';
const HIDDEN_TOPIC = 'soraxiv-hidden';
const CACHE_TTL = 900;      // 15 minutes
const MIN_REFRESH = 60;     // ?refresh=1 ignoré si le cache a moins d'une minute

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: no-cache');

$config = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
$token = $config['github_token'] ?? (getenv('GITHUB_TOKEN') ?: null);

$cacheDir = __DIR__ . '/cache';
$cacheFile = $cacheDir . '/umbra.json';
if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0755, true);
}

$age = is_file($cacheFile) ? time() - (int) filemtime($cacheFile) : PHP_INT_MAX;
$forceRefresh = isset($_GET['refresh']) && $age > MIN_REFRESH;

if ($age < CACHE_TTL && !$forceRefresh) {
    header('X-Cache: hit');
    readfile($cacheFile);
    exit;
}

// Un seul rafraîchissement à la fois : les autres requêtes servent le cache existant.
$lock = @fopen($cacheDir . '/umbra.lock', 'c');
if ($lock && !flock($lock, LOCK_EX | LOCK_NB) && is_file($cacheFile)) {
    header('X-Cache: stale-locked');
    readfile($cacheFile);
    exit;
}

try {
    $json = json_encode(build_list($token), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    $tmp = $cacheFile . '.' . getmypid() . '.tmp';
    if (@file_put_contents($tmp, $json) !== false) {
        @rename($tmp, $cacheFile);
    }
    header('X-Cache: miss');
    echo $json;
} catch (Throwable $e) {
    if (is_file($cacheFile)) {
        header('X-Cache: stale');
        readfile($cacheFile);
    } else {
        http_response_code(502);
        echo json_encode(['error' => 'GitHub indisponible : ' . $e->getMessage()], JSON_UNESCAPED_UNICODE);
    }
} finally {
    if ($lock) {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

// ---------------------------------------------------------------------------

function build_list(?string $token): array
{
    $repos = github_json('https://api.github.com/users/' . OWNER . '/repos?per_page=100&type=owner', $token);
    if (!is_array($repos)) {
        throw new RuntimeException('liste des dépôts illisible');
    }

    $out = [];
    foreach ($repos as $repo) {
        $name = (string) ($repo['name'] ?? '');
        $topics = (array) ($repo['topics'] ?? []);
        if (stripos($name, PREFIX) !== 0 || !empty($repo['fork']) || !empty($repo['archived'])
            || !empty($repo['private']) || in_array(HIDDEN_TOPIC, $topics, true)) {
            continue;
        }

        $release = null;
        try {
            $release = github_json('https://api.github.com/repos/' . OWNER . "/$name/releases/latest", $token);
        } catch (Throwable $e) {
            // Pas encore de release : le widget est listé sans téléchargement.
        }

        $readme = parse_readme(http_get('https://raw.githubusercontent.com/' . OWNER . "/$name/HEAD/README.md", null, false) ?? '');

        $asset = null;
        foreach ((array) ($release['assets'] ?? []) as $a) {
            if (str_ends_with_ci((string) $a['name'], '.dll')) { $asset = $a; break; }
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
            'Tags'         => array_values(array_filter($topics, fn($t) => $t !== HIDDEN_TOPIC)),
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
}

/** Titre (sans le préfixe "Umbra –"), nom du widget en jeu et puces de la section Fonctionnalités. */
function parse_readme(string $md): array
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

function str_ends_with_ci(string $haystack, string $needle): bool
{
    return strcasecmp(substr($haystack, -strlen($needle)), $needle) === 0;
}

function github_json(string $url, ?string $token)
{
    $body = http_get($url, $token, true);
    $data = json_decode((string) $body, true);
    if (!is_array($data)) {
        throw new RuntimeException("réponse invalide pour $url");
    }
    return $data;
}

/** GET HTTP. $strict : lève une exception si le statut n'est pas 200, sinon renvoie null. */
function http_get(string $url, ?string $token, bool $strict): ?string
{
    $headers = ['User-Agent: SoraXIV', 'Accept: application/vnd.github+json'];
    if ($token && strpos($url, 'api.github.com') !== false) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        $body = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);
        if ($body === false && $strict) {
            throw new RuntimeException("$curlError pour $url");
        }
    } else {
        $ctx = stream_context_create(['http' => [
            'header' => implode("\r\n", $headers),
            'timeout' => 10,
            'ignore_errors' => true,
        ]]);
        $body = @file_get_contents($url, false, $ctx);
        $status = 0;
        foreach ($http_response_header ?? [] as $h) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) { $status = (int) $m[1]; }
        }
    }

    if ($body === false || $status !== 200) {
        if ($strict) {
            throw new RuntimeException("HTTP $status pour $url");
        }
        return null;
    }
    return $body;
}
