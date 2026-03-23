<?php
header('Content-Type: application/json');

$scoresFile = 'scores.json';
$maxLeaderboardSize = 10;
$maxNameLength = 12;

// Inicjalizacja pliku, jeśli nie istnieje
if (!file_exists($scoresFile)) {
    file_put_contents($scoresFile, json_encode([]));
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    // Zwróć tabelę liderów
    $currentScores = json_decode(file_get_contents($scoresFile), true);
    if (!is_array($currentScores)) {
        $currentScores = [];
    }
    echo json_encode($currentScores);
    exit;
} elseif ($method === 'POST') {
    // Dodawanie nowego wyniku
    $input = file_get_contents('php://input');
    $data = json_decode($input, true);

    if (isset($data['name']) && isset($data['score'])) {
        $name = trim(strip_tags($data['name']));
        $score = intval($data['score']);

        if ($score < 0) $score = 0;
        
        // Ograniczenie długości nazwy
        if (mb_strlen($name) > $maxNameLength) {
            $name = mb_substr($name, 0, $maxNameLength);
        }
        
        if (empty($name)) {
            $name = "Anonymous";
        }

        $currentScores = json_decode(file_get_contents($scoresFile), true);
        if (!is_array($currentScores)) {
            $currentScores = [];
        }

        // Dodaj nowy wynik
        $currentScores[] = [
            'name' => $name,
            'score' => $score,
            'date' => date('Y-m-d H:i')
        ];

        // Sortowanie po najwyższych wynikach
        usort($currentScores, function($a, $b) {
            return $b['score'] - $a['score'];
        });

        // Ogranicz do top 10
        $currentScores = array_slice($currentScores, 0, $maxLeaderboardSize);

        // Zapisz z powrotem
        file_put_contents($scoresFile, json_encode($currentScores));

        echo json_encode(['status' => 'success', 'data' => $currentScores]);
    } else {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid data format. Expected name and score.']);
    }
    exit;
} else {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
}
