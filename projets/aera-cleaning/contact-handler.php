<?php
/**
 * ÆRĀ Cleaning — Traitement du formulaire de contact (v2 sécurisée).
 * Reçoit les données du formulaire (JSON) envoyées par public/js/script.js
 * et envoie 3 emails via la fonction mail() native du serveur Hostinger :
 *   1) Notification interne  -> contact@aera.cleaning
 *   2) Copie personnelle     -> issameddine.matoug29@gmail.com
 *   3) Confirmation client   -> l'adresse email saisie dans le formulaire
 *
 * Changements v2 :
 *   - Sanitization anti-injection d'en-têtes (CRLF) sur tous les champs
 *   - Limites de longueur sur chaque champ
 *   - Rate limiting par session (max 3 envois / 10 minutes)
 *   - La confirmation client ne reprend plus le message libre
 *     (anti-abus : empêche d'utiliser le site comme relais de spam)
 */

header('Content-Type: application/json; charset=utf-8');

// N'accepter que les requêtes POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
    exit;
}

/* ---------- Rate limiting par session : max 3 envois / 10 min ---------- */
session_start();
$now = time();
$_SESSION['aera_form_hits'] = array_filter(
    $_SESSION['aera_form_hits'] ?? [],
    fn($t) => ($now - $t) < 600
);
if (count($_SESSION['aera_form_hits']) >= 3) {
    http_response_code(429);
    echo json_encode(['success' => false, 'message' => 'Trop de demandes. Merci de réessayer dans quelques minutes.']);
    exit;
}

// Le formulaire envoie du JSON (fetch + JSON.stringify côté client)
$raw  = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data)) {
    $data = $_POST; // filet de sécurité si jamais envoyé en form-data classique
}

/**
 * Nettoie un champ texte destiné à un en-tête ou corps d'email :
 * - supprime les retours à la ligne (anti header injection)
 * - supprime les caractères de contrôle
 * - limite la longueur
 */
function aera_cut(string $value, int $maxLen): string {
    return function_exists('mb_substr') ? mb_substr($value, 0, $maxLen) : substr($value, 0, $maxLen);
}

function aera_clean(string $value, int $maxLen): string {
    $value = str_ireplace(["\r", "\n", '%0a', '%0d'], ' ', $value);
    $value = preg_replace('/[\x00-\x1F\x7F]/u', '', $value);
    return aera_cut(trim($value), $maxLen);
}

$name    = aera_clean((string)($data['name']    ?? ''), 100);
$company = aera_clean((string)($data['company'] ?? ''), 100);
$email   = aera_clean((string)($data['email']   ?? ''), 254);
$service = aera_clean((string)($data['service'] ?? ''), 100);

// Le message peut garder ses retours à la ligne (corps uniquement, jamais en en-tête),
// mais on retire les autres caractères de contrôle et on limite à 3000 caractères.
$message = (string)($data['message'] ?? '');
$message = preg_replace('/[^\P{C}\n]/u', '', $message);
$message = aera_cut(trim($message), 3000);

// Piège à spam (honeypot) : champ caché "website" invisible pour les humains.
// Si rempli, c'est un bot -> on répond "succès" sans rien envoyer.
if (!empty($data['website'])) {
    echo json_encode(['success' => true]);
    exit;
}

// Validation
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Nom et email valides requis']);
    exit;
}

$companyLabel = $company !== '' ? $company : '-';
$serviceLabel = $service !== '' ? $service : '-';
$messageLabel = $message !== '' ? $message : '-';

function aera_subject(string $text): string {
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}

/* ---------- 1) Notification interne (contact@aera.cleaning) ---------- */
$internalSubject = aera_subject('Nouvelle demande de devis — ' . $name);
$internalBody = implode("\r\n", [
    'Nouvelle demande via le formulaire du site aera.cleaning',
    '',
    'Nom : ' . $name,
    'Entreprise : ' . $companyLabel,
    'Email : ' . $email,
    'Service demandé : ' . $serviceLabel,
    '',
    'Message :',
    $messageLabel,
]);
$internalHeaders  = "From: ÆRĀ Cleaning — Site <noreply@aera.cleaning>\r\n";
$internalHeaders .= "Reply-To: " . $name . " <" . $email . ">\r\n";
$internalHeaders .= "MIME-Version: 1.0\r\n";
$internalHeaders .= "Content-Type: text/plain; charset=UTF-8\r\n";

$sentContact = @mail('contact@aera.cleaning', $internalSubject, $internalBody, $internalHeaders);

/* ---------- 2) Copie personnelle ---------- */
$sentPersonal = @mail('issameddine.matoug29@gmail.com', $internalSubject, $internalBody, $internalHeaders);

/* ---------- 3) Confirmation au client ----------
   ⚠️ Ne reprend volontairement PAS le message libre : cela empêche
   quiconque d'utiliser le formulaire pour envoyer du contenu arbitraire
   à une adresse tierce depuis contact@aera.cleaning. */
$clientSubject = aera_subject('Votre demande de devis — ÆRĀ Cleaning');
$clientBody = implode("\r\n", [
    'Bonjour,',
    '',
    'Nous avons bien reçu votre demande de devis via le site aera.cleaning.',
    '',
    'Notre équipe l\'examine et revient vers vous sous 24h avec une',
    'proposition claire et sans engagement.',
    '',
    'Si vous n\'êtes pas à l\'origine de cette demande, vous pouvez',
    'simplement ignorer cet email.',
    '',
    "À très vite,",
    "L'équipe ÆRĀ Cleaning",
    '+32 460 94 86 52 · contact@aera.cleaning',
]);
$clientHeaders  = "From: ÆRĀ Cleaning <contact@aera.cleaning>\r\n";
$clientHeaders .= "MIME-Version: 1.0\r\n";
$clientHeaders .= "Content-Type: text/plain; charset=UTF-8\r\n";

$sentClient = @mail($email, $clientSubject, $clientBody, $clientHeaders);

/* Le formulaire est considéré réussi tant que la notification interne part. */
if ($sentContact) {
    $_SESSION['aera_form_hits'][] = $now; // comptabiliser l'envoi réussi
    echo json_encode([
        'success' => true,
        'personalNotified' => $sentPersonal,
        'clientNotified'   => $sentClient,
    ]);
} else {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => "Erreur lors de l'envoi. Merci de réessayer ou de nous contacter directement."]);
}
