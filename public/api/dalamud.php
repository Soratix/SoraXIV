<?php
// Repo Dalamud combiné, servi sur /repo.json (voir build_dalamud.php).
declare(strict_types=1);
require __DIR__ . '/build_dalamud.php';

send_json(fn() => dalamud_data()['repo']);
