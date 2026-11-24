<?php
/**
 * SoraXIV — code partagé par les API (GitHub, cache, réponses JSON).
 */
declare(strict_types=1);

const OWNER = 'Soratix';
const UMBRA_PREFIX = 'Umbra';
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
 * Envoie la réponse JSON de $name depuis le cache, ou la reconstruit avec $build()
 * quand le cache a expiré. Si la reconstruction échoue, l'ancien cache est servi.
 */
function serve_cached_json(string $name, callable $build): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Cache-Control: no-cache');

    if (!is_dir(CACHE_DIR)) {
        @mkdir(CACHE_DIR, 0755, true);
    }
    $file = CACHE_DIR . "/$name.json";
    $age = is_file($file) ? time() - (int) filemtime($file) : PHP_INT_MAX;
    $refresh = isset($_GET['refresh']) && $age > MIN_REFRESH;

    if ($age < CACHE_TTL && !$refresh) {
        header('X-Cache: hit');
        readfile($file);
        return;
    }

    // Un seul rafraîchissement à la fois : les autres requêtes servent le cache existant.
    $lock = @fopen(CACHE_DIR . "/$name.lock", 'c');
    if ($lock && !flock($lock, LOCK_EX | LOCK_NB) && is_file($file)) {
        header('X-Cache: stale-locked');
        readfile($file);
        return;
    }

    try {
        $json = json_encode($build(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
        write_atomic($file, $json);
        header('X-Cache: miss');
        echo $json;
    } catch (Throwable $e) {
        if (is_file($file)) {
            header('X-Cache: stale');
            readfile($file);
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
}

function write_atomic(string $file, string $data): void
{
    $tmp = $file . '.' . getmypid() . '.tmp';
    if (@file_put_contents($tmp, $data) !== false) {
        @rename($tmp, $file);
    }
}

/** Dépôts publics du propriétaire, hors forks, archivés et dépôts masqués. */
function owner_repos(): array
{
    $repos = github_json('https://api.github.com/users/' . OWNER . '/repos?per_page=100&type=owner');
    return array_values(array_filter($repos, fn($r) =>
        empty($r['fork']) && empty($r['archived']) && empty($r['private'])
        && !in_array(HIDDEN_TOPIC, (array) ($r['topics'] ?? []), true)));
}

/** Dernière release publiée d'un dépôt, ou null s'il n'en a pas. */
function latest_release(string $repo): ?array
{
    try {
        return github_json('https://api.github.com/repos/' . OWNER . "/$repo/releases/latest");
    } catch (Throwable $e) {
        return null;
    }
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
