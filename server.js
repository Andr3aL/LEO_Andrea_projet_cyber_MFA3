const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = 3000;

// BDD
const db = new Database(path.join(__dirname, 'app.db'));
db.pragma('journal_mode = WAL');

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        phone TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT DEFAULT (datetime('now', 'localtime')),
        action TEXT NOT NULL,
        email TEXT,
        ip TEXT,
        details TEXT
    );

    CREATE TABLE IF NOT EXISTS mfa_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        code TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        used INTEGER DEFAULT 0
    );
`);

// Créer un user de test s'il n'y en a pas
const testUser = db.prepare('SELECT id FROM users WHERE email = ?').get('aleo759291@gmail.com');
if (!testUser) {
    const hash = bcrypt.hashSync('!@t3stMDP@!', 10);
    db.prepare('INSERT INTO users (email, password_hash, phone) VALUES (?, ?, ?)').run('aleo759291@gmail.com', hash, '+33703242519');
    console.log('Utilisateur de test créé : aleo759291@gmail.com / !@t3stMDP@!');
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 30 * 60 * 1000 } // 30 min
}));

// Helpers
function logAction(action, email, ip, details) {
    db.prepare('INSERT INTO logs (action, email, ip, details) VALUES (?, ?, ?, ?)').run(action, email || null, ip, details || null);
}

function generateCode() {
    return String(Math.floor(100000 + Math.random() * 900000)); // 6 chiffres
}

// Routes API
// Etape 1 : Email + mdp
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const ip = req.ip;

    logAction('LOGIN_ATTEMPT', email, ip, `Email saisi: ${email}`);

    if (!email || !password) {
        logAction('LOGIN_FAIL', email, ip, 'Champs manquants');
        return res.json({ success: false, message: 'Email et mot de passe requis.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        logAction('LOGIN_FAIL', email, ip, `Mot de passe saisi: ${password} - Echec authentification`);
        return res.json({ success: false, message: 'Email ou mot de passe incorrect.' });
    }

    // Génération du code email
    const emailCode = generateCode();
    db.prepare('INSERT INTO mfa_codes (user_id, type, code) VALUES (?, ?, ?)').run(user.id, 'email', emailCode);

    logAction('MFA_EMAIL_SENT', email, ip, `Code email envoyé: ${emailCode}`);
    console.log(`[MFA EMAIL] Code pour ${email}: ${emailCode}`);

    req.session.mfaUserId = user.id;
    req.session.mfaStep = 'email';

    res.json({ success: true, step: 'email_code', message: 'Code envoyé par email.' });
});

// Etape 2 : Vérification du code email
app.post('/api/verify-email-code', (req, res) => {
    const { code } = req.body;
    const ip = req.ip;

    if (!req.session.mfaUserId || req.session.mfaStep !== 'email') {
        return res.json({ success: false, message: 'Session invalide.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.mfaUserId);
    logAction('MFA_EMAIL_VERIFY', user.email, ip, `Code email saisi: ${code}`);

    const validCode = db.prepare(
        'SELECT * FROM mfa_codes WHERE user_id = ? AND type = ? AND used = 0 ORDER BY id DESC LIMIT 1'
    ).get(req.session.mfaUserId, 'email');

    if (!validCode || validCode.code !== code) {
        logAction('MFA_EMAIL_FAIL', user.email, ip, `Code incorrect: ${code}`);
        return res.json({ success: false, message: 'Code email incorrect.' });
    }
    db.prepare('UPDATE mfa_codes SET used = 1 WHERE id = ?').run(validCode.id);

    // Génération du code SMS
    const smsCode = generateCode();
    db.prepare('INSERT INTO mfa_codes (user_id, type, code) VALUES (?, ?, ?)').run(user.id, 'sms', smsCode);

    logAction('MFA_SMS_SENT', user.email, ip, `Code SMS envoyé au ${user.phone}: ${smsCode}`);
    console.log(`[MFA SMS] Code pour ${user.email} (${user.phone}): ${smsCode}`);

    req.session.mfaStep = 'sms';
    res.json({
        success: true,
        step: 'sms_code',
        phone: user.phone.replace(/.(?=.{4})/g, '*'),
        message: 'Code SMS envoyé.'
    });
    
});

// Etape 3 : Vériffication du code SMS

app.post('/api/verify-sms-code', (req, res) => {
    const { code } = req.body;
    const ip = req.ip;

    if (!req.session.mfaUserId || req.session.mfaStep !== 'sms') {
        return res.json({ success: false, message: 'Session invalide.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.mfaUserId);
    logAction('MFA_SMS_VERIFY', user.email, ip, `Code SMS saisi: ${code}`);

    const validCode = db.prepare(
        'SELECT * FROM mfa_codes WHERE user_id = ? AND type = ? AND used = 0 ORDER BY id DESC LIMIT 1'
    ).get(req.session.mfaUserId, 'sms');

    if (!validCode || validCode.code !== code) {
        logAction('MFA_SMS_FAIL', user.email, ip, `Code SMS incorrect: ${code}`);
        return res.json({ success: false, message: 'Code SMS incorrect.' });
    }

    db.prepare('UPDATE mfa_codes SET used = 1 WHERE id = ?').run(validCode.id);

    req.session.authenticated = true;
    req.session.userEmail = user.email;
    delete req.session.mfaStep;

    logAction('LOGIN_SUCCESS', user.email, ip, 'Connexion MFA3 réussie');
    res.json({ success: true, step: 'done', message: 'Connexion réussie !' });
    
});

// Déconnection
app.post('/api/logout', (req, res) => {
    const email = req.session.userEmail;
    logAction('LOGOUT', email, req.ip, 'Déconnexion');
    req.session.destroy(() => {
    res.json({ success: true });
    });
});

// Statut de session
app.get('/api/status', (req, res) => {
    res.json({ authenticated: !!req.session.authenticated, email: req.session.userEmail || null });
});

// Logs (accessibles uniquement si on est connecté)
app.get('/api/logs', (req, res) => {
    if (!req.session.authenticated) {
        return res.status(401).json({ error: 'Non autorisé' });
    }
    const logs = db.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT 200').all();
    res.json(logs);
});

app.listen(PORT, () => {
    console.log(`Server démarré sur http://localhost:${PORT}`);
    
});
