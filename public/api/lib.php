<?php
/**
 * SoraXIV — code partagé par les API (GitHub, cache, statistiques, réponses JSON).
 */
declare(strict_types=1);

const OWNER = 'Soratix';
const HIDDEN_TOPIC = 'soraxiv-hidden';
const CACHE_TTL = 900;      // 15 minutes
const MIN_REFRESH = 60;     // ?refresh=1 ignoré si le cache a moins d'une minute
const CACHE_DIR = __DIR__ . '/cache';

function github_token(): ?string
{
    static $token = false;
    if ($token === false) {
        $config = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
        $token = ($config['github_token'] ?? '') ?: (getenv('GITHUB_TOKEN') ?: null);
    }
    return $token;
}

/**
 * Données de $name : depuis le cache, ou reconstruites avec $build() quand le cache a expiré.
 * Si la reconstruction échoue, l'ancien cache est utilisé ; sans cache, l'exception remonte.
 */
function cached_build(string $name, callable $build): array
{
    if (!is_dir(CACHE_DIR)) {
        @mkdir(CACHE_DIR, 0755, true);
    }
    $file = CACHE_DIR . "/$name.json";
    $age = is_file($file) ? time() - (int) filemtime($file) : PHP_INT_MAX;
    $refresh = isset($_GET['refresh']) && $age > MIN_REFRESH;

    $read = function () use ($file): ?array {
        $data = json_decode((string) @file_get_contents($file), true);
        return is_array($data) ? $data : null;
    };

    if ($age < CACHE_TTL && !$refresh && ($data = $read()) !== null) {
        header('X-Cache: hit');
        return $data;
    }

    // Un seul rafraîchissement à la fois : les autres requêtes utilisent le cache existant.
    $lock = @fopen(CACHE_DIR . "/$name.lock", 'c');
    if ($lock && !flock($lock, LOCK_EX | LOCK_NB) && ($data = $read()) !== null) {
        header('X-Cache: stale-locked');
        return $data;
    }

    try {
        $data = $build();
        write_atomic($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        header('X-Cache: miss');
        return $data;
    } catch (Throwable $e) {
        if (($data = $read()) !== null) {
            header('X-Cache: stale');
            return $data;
        }
        throw $e;
    } finally {
        if ($lock) {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}

/** Envoie $produce() en JSON ; en cas d'échec, une erreur 502 lisible. */
function send_json(callable $produce): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Cache-Control: no-cache');
    try {
        $data = $produce();
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    } catch (Throwable $e) {
        http_response_code(502);
        echo json_encode(['error' => 'GitHub indisponible : ' . $e->getMessage()], JSON_UNESCAPED_UNICODE);
    }
}

function write_atomic(string $file, string $data): void
{
    $tmp = $file . '.' . getmypid() . '.tmp';
    if (@file_put_contents($tmp, $data) !== false) {
        @rename($tmp, $file);
    }
}

/** Dépôts publics du propriétaire dont le nom commence par $prefix (hors forks, archivés, masqués). */
function owner_repos(string $prefix): array
{
    $repos = github_json('https://api.github.com/users/' . OWNER . '/repos?per_page=100&type=owner');
    return array_values(array_filter($repos, fn($r) =>
        stripos((string) $r['name'], $prefix) === 0
        && empty($r['fork']) && empty($r['archived']) && empty($r['private'])
        && !in_array(HIDDEN_TOPIC, (array) ($r['topics'] ?? []), true)));
}

/** Releases publiées d'un dépôt, de la plus récente à la plus ancienne (hors brouillons). */
function repo_releases(string $repo): array
{
    try {
        $all = github_json('https://api.github.com/repos/' . OWNER . "/$repo/releases?per_page=100");
    } catch (Throwable $e) {
        return [];
    }
    return array_values(array_filter($all, fn($r) => empty($r['draft'])));
}

/** Dernière release stable (hors pré-versions), ou null. */
function latest_stable(array $releases): ?array
{
    foreach ($releases as $r) {
        if (empty($r['prerelease'])) {
            return $r;
        }
    }
    return null;
}

/** Premier fichier de la release dont le nom correspond à $pattern (regex), ou null. */
function find_asset(?array $release, string $pattern): ?array
{
    foreach ((array) ($release['assets'] ?? []) as $a) {
        if (preg_match($pattern, (string) $a['name'])) {
            return $a;
        }
    }
    return null;
}

/**
 * Statistiques de téléchargement d'un dépôt : total, détail par version (fichiers correspondant
 * à $pattern) et historique quotidien du total, enregistré dans le cache à chaque reconstruction.
 */
function release_stats(string $repo, array $releases, string $pattern): array
{
    $perVersion = [];
    $total = 0;
    foreach ($releases as $r) {
        $count = 0;
        foreach ((array) ($r['assets'] ?? []) as $a) {
            if (preg_match($pattern, (string) $a['name'])) {
                $count += (int) $a['download_count'];
            }
        }
        $total += $count;
        $perVersion[] = [
            'Version'    => preg_replace('/^v/i', '', (string) $r['tag_name']),
            'Date'       => $r['published_at'] ?? null,
            'Downloads'  => $count,
            'Prerelease' => !empty($r['prerelease']),
        ];
    }
    $perVersion = array_reverse($perVersion);   // de la plus ancienne à la plus récente

    // Historique : une valeur par jour (UTC), la dernière mesure du jour l'emporte.
    $histFile = CACHE_DIR . '/history-' . preg_replace('/[^A-Za-z0-9_.-]/', '_', $repo) . '.json';
    $history = json_decode((string) @file_get_contents($histFile), true);
    if (!is_array($history)) {
        $history = [];
    }
    $history[gmdate('Y-m-d')] = $total;
    ksort($history);
    write_atomic($histFile, json_encode($history));

    $points = [];
    foreach ($history as $day => $value) {
        $points[] = ['Date' => $day, 'Total' => (int) $value];
    }
    return ['Total' => $total, 'Releases' => $perVersion, 'History' => $points];
}

/** Fichier brut de la branche par défaut d'un dépôt, ou null. (Hors quota de l'API GitHub.) */
function raw_file(string $repo, string $path): ?string
{
    return http_get('https://raw.githubusercontent.com/' . OWNER . "/$repo/HEAD/$path", false);
}

function public_topics(array $repo): array
{
    return array_values(array_filter((array) ($repo['topics'] ?? []), fn($t) => $t !== HIDDEN_TOPIC));
}

function github_json(string $url): array
{
    $data = json_decode((string) http_get($url, true), true);
    if (!is_array($data)) {
        throw new RuntimeException("réponse invalide pour $url");
    }
    return $data;
}

/** GET HTTP. $strict : lève une exception si le statut n'est pas 200, sinon renvoie null. */
function http_get(string $url, bool $strict, int $timeout = 10): ?string
{
    $headers = ['User-Agent: SoraXIV', 'Accept: application/vnd.github+json'];
    $token = github_token();
    if ($token && strpos($url, 'api.github.com') !== false) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    $error = '';
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        $body = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $error = curl_error($ch);
        curl_close($ch);
    } else {
        $ctx = stream_context_create(['http' => [
            'header' => implode("\r\n", $headers),
            'timeout' => $timeout,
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
            throw new RuntimeException(($error ?: "HTTP $status") . " pour $url");
        }
        return null;
    }
    return $body;
}
