<?php
/**
 * Vérifie le jeton GitHub de public/api/config.php sans l'afficher.
 * Usage : php check-token.php   (en local, ou en SSH sur OVH depuis le dossier soraxiv)
 */
declare(strict_types=1);
require __DIR__ . '/public/api/lib.php';

$token = github_token();
if (!$token) {
    echo "Aucun jeton dans public/api/config.php : limite de 60 requêtes/heure.\n";
    exit(1);
}
echo 'Jeton trouvé (' . strlen($token) . " caractères, commence par " . substr($token, 0, 11) . "…).\n";

try {
    $limits = github_json('https://api.github.com/rate_limit');
} catch (Throwable $e) {
    echo "ÉCHEC : GitHub refuse le jeton (" . $e->getMessage() . ").\n";
    echo "Vérifiez qu'il est copié en entier et qu'il n'a pas expiré.\n";
    exit(1);
}

$core = $limits['resources']['core'] ?? [];
printf("OK : limite de %d requêtes/heure (%d restantes).\n", $core['limit'] ?? 0, $core['remaining'] ?? 0);

try {
    github_json('https://api.github.com/users/' . OWNER . '/repos?per_page=1');
    echo "OK : lecture des dépôts publics de " . OWNER . " autorisée.\n";
} catch (Throwable $e) {
    echo "ÉCHEC : lecture des dépôts impossible (" . $e->getMessage() . ").\n";
    exit(1);
}
