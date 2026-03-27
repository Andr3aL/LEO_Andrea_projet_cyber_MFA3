function showMsg(text, type) {
    const m = document.getElementById('msg');
    m.textContent = text;
    m.className = 'message ' + type;
}

function clearMsg() {
    document.getElementById('msg').className = 'message';
}

function setStep(n) {
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.getElementById(n === 4 ? 'stepDone' : 'step' + n).classList.add('active');
    for (let i = 1; i <= 3; i++) {
        const dot = document.getElementById('dot' + i);
        dot.classList.remove('active', 'done');
        if (i < n) dot.classList.add('done');
        else if (i === n) dot.classList.add('active');
    }
}

async function submitLogin() {
    clearMsg();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (data.success) {
        showMsg(data.message, 'success');
        setStep(2);
    } else {
        showMsg(data.message, 'error');
    }
}

async function submitEmailCode() {
    clearMsg();
    const code = document.getElementById('emailCode').value;
    const res = await fetch('/api/verify-email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById('phoneDisplay').textContent = data.phone;
        showMsg(data.message, 'success');
        setStep(3);
    } else {
        showMsg(data.message, 'error');
    }
}

async function submitSmsCode() {
    clearMsg();
    const code = document.getElementById('smsCode').value;
    const res = await fetch('/api/verify-sms-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById('userEmail').textContent = document.getElementById('email').value;
        showMsg('', 'success');
        setStep(4);
        document.querySelector('.step-indicator').style.display = 'none';
        document.getElementById('msg').style.display = 'none';
    } else {
        showMsg(data.message, 'error');
    }
}

async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    document.getElementById('logsPanel').classList.remove('visible');
    document.querySelector('.step-indicator').style.display = 'flex';
    document.getElementById('msg').style.display = '';
    document.getElementById('email').value = '';
    document.getElementById('password').value = '';
    document.getElementById('emailCode').value = '';
    document.getElementById('smsCode').value = '';
    clearMsg();
    setStep(1);
}

function toggleLogs() {
    const panel = document.getElementById('logsPanel');
    if (panel.classList.contains('visible')) {
        panel.classList.remove('visible');
    } else {
        panel.classList.add('visible');
        loadLogs();
    }
}

function actionTag(action) {
    if (action.includes('SUCCESS')) return '<span class="tag tag-success">' + action + '</span>';
    if (action.includes('FAIL')) return '<span class="tag tag-fail">' + action + '</span>';
    if (action === 'LOGOUT') return '<span class="tag tag-logout">' + action + '</span>';
    return '<span class="tag tag-info">' + action + '</span>';
}

async function loadLogs() {
    const res = await fetch('/api/logs');
    if (!res.ok) return;
    const logs = await res.json();
    const tbody = document.getElementById('logsBody');
    tbody.innerHTML = logs.map(l => `
        <tr>
        <td>${l.timestamp}</td>
        <td>${actionTag(l.action)}</td>
        <td>${l.email || '-'}</td>
        <td>${l.ip || '-'}</td>
        <td>${l.details || '-'}</td>
        </tr>
    `).join('');
}

// Vérifier si on est déjà connecté
fetch('/api/status').then(r => r.json()).then(data => {
    if (data.authenticated) {
        document.getElementById('userEmail').textContent = data.email;
        setStep(4);
        document.querySelector('.step-indicator').style.display = 'none';
    }
});

// Soumettre avec Entrée
document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (document.getElementById('step1').classList.contains('active')) submitLogin();
    else if (document.getElementById('step2').classList.contains('active')) submitEmailCode();
    else if (document.getElementById('step3').classList.contains('active')) submitSmsCode();
});
