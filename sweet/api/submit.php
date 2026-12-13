<?php
/**
 * Приём заявок с сайта: обратный звонок, отзыв, заказ (доставка / самовывоз).
 * Принимает POST (JSON или обычная форма), поле type: callback | review | order.
 * Отвечает JSON: {"ok":true,"id":123} или {"ok":false,"error":"..."}.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
date_default_timezone_set('Europe/Moscow');

function respond(int $code, array $data): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $message, int $code = 422): void
{
    respond($code, ['ok' => false, 'error' => $message]);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    fail('Метод не поддерживается', 405);
}

/* ---- Входные данные: JSON или обычная форма ---- */
$raw = file_get_contents('php://input');
$in = json_decode((string) $raw, true);
if (!is_array($in)) {
    $in = $_POST;
}

/* Поле-ловушка для ботов: человек его не видит и не заполняет */
if (trim((string) ($in['website'] ?? '')) !== '') {
    respond(200, ['ok' => true]);
}

function str(array $in, string $key, int $max): string
{
    $v = trim((string) ($in[$key] ?? ''));
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $v) ?? '';
    return mb_substr($v, 0, $max);
}

function valid_name(string $v): bool
{
    return mb_strlen($v) >= 2 && preg_match('/^[\p{L}\s-]+$/u', $v) === 1;
}

function clean_phone(string $v): ?string
{
    $d = preg_replace('/\D/', '', $v) ?? '';
    if (strlen($d) === 11 && $d[0] === '8') {
        $d = '7' . substr($d, 1);
    }
    return (strlen($d) === 11 && $d[0] === '7') ? $d : null;
}

/* ---- Подключение к БД ---- */
$cfg = require __DIR__ . '/config.php';
try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $cfg['host'], $cfg['port'], $cfg['dbname'], $cfg['charset']),
        $cfg['user'],
        $cfg['pass'],
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (PDOException $e) {
    error_log('[sweet] DB connect: ' . $e->getMessage());
    fail('Сервис временно недоступен', 503);
}

/* Защита от повторной отправки: не чаще раза в 30 секунд с одним телефоном */
function too_often(PDO $pdo, string $table, string $phone): bool
{
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM `$table` WHERE phone = ? AND created_at > (NOW() - INTERVAL 30 SECOND)");
    $stmt->execute([$phone]);
    return (int) $stmt->fetchColumn() > 0;
}

$type = (string) ($in['type'] ?? '');

try {
    switch ($type) {

        /* ===== Обратный звонок ===== */
        case 'callback':
            $name  = str($in, 'name', 100);
            $phone = clean_phone((string) ($in['phone'] ?? ''));
            if (!valid_name($name)) { fail('Укажите имя (только буквы)'); }
            if ($phone === null)    { fail('Укажите телефон в формате +7 XXX XXX-XX-XX'); }
            if (too_often($pdo, 'callbacks', $phone)) { fail('Заявка уже отправлена, подождите немного', 429); }

            $stmt = $pdo->prepare('INSERT INTO callbacks (name, phone) VALUES (?, ?)');
            $stmt->execute([$name, $phone]);
            respond(200, ['ok' => true, 'id' => (int) $pdo->lastInsertId()]);

        /* ===== Отзыв ===== */
        case 'review':
            $name   = str($in, 'name', 100);
            $rating = (int) ($in['rating'] ?? 0);
            $text   = str($in, 'text', 2000);
            if (!valid_name($name))        { fail('Укажите имя (только буквы)'); }
            if ($rating < 1 || $rating > 5) { fail('Выберите оценку от 1 до 5'); }
            if (mb_strlen($text) < 10)     { fail('Отзыв слишком короткий'); }

            $dup = $pdo->prepare('SELECT COUNT(*) FROM reviews WHERE name = ? AND text = ?');
            $dup->execute([$name, $text]);
            if ((int) $dup->fetchColumn() > 0) { fail('Такой отзыв уже отправлен', 429); }

            $stmt = $pdo->prepare('INSERT INTO reviews (name, rating, text) VALUES (?, ?, ?)');
            $stmt->execute([$name, $rating, $text]);
            respond(200, ['ok' => true, 'id' => (int) $pdo->lastInsertId()]);

        /* ===== Заказ: доставка или самовывоз ===== */
        case 'order':
            $name     = str($in, 'name', 100);
            $phone    = clean_phone((string) ($in['phone'] ?? ''));
            $email    = str($in, 'email', 150);
            $item     = str($in, 'item', 100);
            $qty      = (int) ($in['quantity'] ?? 0);
            $receive  = (string) ($in['receive'] ?? '');
            $date     = str($in, 'date', 10);
            $address  = str($in, 'address', 255);
            $comment  = str($in, 'comment', 1000);

            if (!valid_name($name))  { fail('Укажите имя (только буквы)'); }
            if ($phone === null)     { fail('Укажите телефон в формате +7 XXX XXX-XX-XX'); }
            if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) { fail('Проверьте email'); }
            if ($item === '')        { fail('Выберите десерт'); }
            if ($qty < 1 || $qty > 500) { fail('Количество должно быть от 1 до 500'); }
            if (!in_array($receive, ['delivery', 'pickup'], true)) { fail('Выберите доставку или самовывоз'); }

            $d = DateTime::createFromFormat('!Y-m-d', $date);
            $okDate = $d && $d->format('Y-m-d') === $date;
            if (!$okDate || $d < new DateTime('today') || $d > new DateTime('+1 year')) {
                fail('Укажите корректную дату получения');
            }
            if ($receive === 'delivery' && $address === '') { fail('Укажите адрес доставки'); }
            if ($receive === 'pickup') { $address = ''; }
            if (too_often($pdo, 'orders', $phone)) { fail('Заказ уже отправлен, подождите немного', 429); }

            $stmt = $pdo->prepare(
                'INSERT INTO orders (name, phone, email, item, quantity, receive_type, receive_date, address, comment)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $name, $phone, $email !== '' ? $email : null, $item, $qty, $receive, $date,
                $address !== '' ? $address : null, $comment !== '' ? $comment : null,
            ]);
            respond(200, ['ok' => true, 'id' => (int) $pdo->lastInsertId()]);

        default:
            fail('Неизвестный тип заявки', 400);
    }
} catch (PDOException $e) {
    error_log('[sweet] DB query: ' . $e->getMessage());
    fail('Не удалось сохранить заявку', 500);
}
