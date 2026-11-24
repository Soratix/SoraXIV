<?php
// Liste automatique des widgets Umbra (voir build_umbra.php).
declare(strict_types=1);
require __DIR__ . '/build_umbra.php';

send_json(fn() => umbra_data()['items']);
