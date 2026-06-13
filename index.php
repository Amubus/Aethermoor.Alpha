<?php
/**
 * Aethermoor - PHP Router
 * Simple explicit routing for shared hosting
 */

$request_uri = $_SERVER['REQUEST_URI'];
$path = parse_url($request_uri, PHP_URL_PATH);
$path = trim($path, '/');

// Exact static file paths
if ($path === 'css/website.css' || $path === 'css/website.css/') {
    header('Content-Type: text/css');
    readfile(__DIR__ . '/website/css/website.css');
    exit;
}
if ($path === 'js/website.js' || $path === 'js/website.js/') {
    header('Content-Type: application/javascript');
    readfile(__DIR__ . '/website/js/website.js');
    exit;
}

// General static files - css/
if (strpos($path, 'css/') === 0) {
    $file = __DIR__ . '/website/' . $path;
    if (is_file($file)) {
        header('Content-Type: text/css');
        readfile($file);
        exit;
    }
    header('HTTP/1.1 404 Not Found');
    exit;
}

// General static files - js/
if (strpos($path, 'js/') === 0) {
    $file = __DIR__ . '/website/' . $path;
    if (is_file($file)) {
        header('Content-Type: application/javascript');
        readfile($file);
        exit;
    }
    header('HTTP/1.1 404 Not Found');
    exit;
}

// General static files - images/
if (strpos($path, 'images/') === 0) {
    $file = __DIR__ . '/website/' . $path;
    if (is_file($file)) {
        $ext = pathinfo($path, PATHINFO_EXTENSION);
        $types = ['png'=>'image/png','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','gif'=>'image/gif','svg'=>'image/svg+xml','webp'=>'image/webp'];
        if (isset($types[$ext])) header('Content-Type: ' . $types[$ext]);
        readfile($file);
        exit;
    }
    header('HTTP/1.1 404 Not Found');
    exit;
}

// Root
if (empty($path)) {
    include __DIR__ . '/website/index.html';
    exit;
}

// Setup
if ($path === 'setup' || strpos($path, 'setup/') === 0) {
    include __DIR__ . '/setup/index.php';
    exit;
}

// Website
if (strpos($path, 'website/') === 0) {
    $file = __DIR__ . '/' . $path;
    if (is_file($file)) {
        $ext = pathinfo($path, PATHINFO_EXTENSION);
        $types = ['html'=>'text/html','css'=>'text/css','js'=>'application/javascript','json'=>'application/json'];
        if (isset($types[$ext])) header('Content-Type: ' . $types[$ext]);
        readfile($file);
        exit;
    }
    if (is_dir(__DIR__ . '/' . $path)) {
        include __DIR__ . '/' . $path . '/index.html';
    } else {
        include __DIR__ . '/website/index.html';
    }
    exit;
}

// Frontend / Game
if ($path === 'game' || $path === 'play' || strpos($path, 'frontend/') === 0) {
    $file = __DIR__ . '/' . $path;
    if (is_file($file)) {
        $ext = pathinfo($path, PATHINFO_EXTENSION);
        $types = ['html'=>'text/html','css'=>'text/css','js'=>'application/javascript'];
        if (isset($types[$ext])) header('Content-Type: ' . $types[$ext]);
        readfile($file);
        exit;
    }
    include __DIR__ . '/frontend/index.html';
    exit;
}

// Admin
if (strpos($path, 'admin/') === 0) {
    $file = __DIR__ . '/' . $path;
    if (is_file($file)) {
        readfile($file);
        exit;
    }
    if (is_dir(__DIR__ . '/' . $path)) {
        include __DIR__ . '/' . $path . '/index.html';
    } else {
        include __DIR__ . '/admin/index.html';
    }
    exit;
}

// API - Backend handles this
// NOTE: If API requests reach here, LiteSpeed Python routing is not configured
// In LiteSpeed control panel, set "Application URL" to "/" for the Python app
if (strpos($path, 'api/') === 0) {
    header('HTTP/1.1 200 OK');
    header('Content-Type: application/json');
    $response = array(
        "status" => "error",
        "message" => "API routes should be handled by Flask. Check LiteSpeed Python App configuration.",
        "help" => "In LiteSpeed control panel, ensure Application URL is set to '/' not '/backend'"
    );
    echo json_encode($response);
    exit;
}

// Default - Frontend
include __DIR__ . '/frontend/index.html';
