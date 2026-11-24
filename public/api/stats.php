<?php
/**
 * Statistiques de téléchargement : api/stats.php?type=dalamud|umbra[&id=…]
 * id = InternalName (Dalamud) ou nom du dépôt (Umbra). Sans id : toutes les statistiques du type.
 */
declare(strict_types=1);
require __DIR__ . '/build_dalamud.php';
require __DIR__ . '/build_umbra.php';

send_json(function () {
    $type = (string) ($_GET['type'] ?? '');
    $id = isset($_GET['id']) ? (string) $_GET['id'] : null;

    if ($type === 'dalamud') {
        $stats = dalamud_data()['stats'];
    } elseif ($type === 'umbra') {
        $stats = umbra_data()['stats'];
    } else {
        http_response_code(400);
        return ['error' => 'Paramètre type attendu : dalamud ou umbra'];
    }

    if ($id === null) {
        return $stats;
    }
    if (!isset($stats[$id])) {
        http_response_code(404);
        return ['error' => 'Plugin introuvable'];
    }
    return $stats[$id];
});
