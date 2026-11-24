<?php
// Routeur pour le serveur PHP local (php -S), qui ignore le .htaccess :
// reproduit la réécriture /repo.json → api/dalamud.php.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path === '/repo.json') {
    require __DIR__ . '/public/api/dalamud.php';
    return true;
}
return false;
