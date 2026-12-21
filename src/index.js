
const VERSION = "3.3.0";
const COMPANY = "REX AI EMPIRE";
const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";
const SESSION_COOKIE = "rex_ceo_session";
const SESSION_SECONDS = 28800;

const DEPARTMENTS = [
  ["Operations", "Mengelola operasional perusahaan"],
  ["Technology", "Mengembangkan produk dan infrastruktur"],
  ["Finance", "Mengelola keuangan perusahaan"],
  ["Marketing", "Mengelola pemasaran dan pertumbuhan"],
  ["Business Development", "Mencari peluang dan mengembangkan bisnis"]
];

const DIRECTORS = [
  ["Claude", "Chief Operating Officer", "Operations", "Anthropic"],
  ["DeepSeek", "Chief Technology Officer", "Technology", "DeepSeek"],
  ["GPT", "Chief Financial Officer", "Finance", "OpenAI"],
  ["Gemini", "Chief Marketing Officer", "Marketing", "Google"]
];

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function html(content) {
  return new Response(content, {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}

async function initialize(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS ai_directors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      department TEXT NOT NULL,
      provider TEXT NOT NULL,
      status TEXT DEFAULT 'inactive',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      assigned_to INTEGER,
      status TEXT DEFAULT 'pending',
      priority TEXT DEFAULT 'normal',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_to) REFERENCES ai_directors(id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      decision TEXT DEFAULT 'pending',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS company_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity TEXT NOT NULL,
      actor TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS finances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS task_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      provider TEXT NOT NULL DEFAULT 'Gemini',
      model TEXT NOT NULL,
      result TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id)
    )`)
  ]);

  await db.batch([
    db.prepare(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_departments_name
      ON departments(name)
    `),
    db.prepare(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_directors_name
      ON ai_directors(name)
    `)
  ]);

  for (const [name, description] of DEPARTMENTS) {
    await db.prepare(`
      INSERT OR IGNORE INTO departments (name, description)
      VALUES (?, ?)
    `).bind(name, description).run();
  }

  for (const [name, role, department, provider] of DIRECTORS) {
    await db.prepare(`
      INSERT OR IGNORE INTO ai_directors
      (name, role, department, provider, status)
      VALUES (?, ?, ?, ?, 'active')
    `).bind(name, role, department, provider).run();
  }
}

async function log(db, activity, actor = "System") {
  await db.prepare(`
    INSERT INTO company_logs (activity, actor)
    VALUES (?, ?)
  `).bind(activity, actor).run();
}

function base64url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value)
  );

  return base64url(new Uint8Array(signature));
}

async function createSession(secret) {
  const payload = base64url(
    new TextEncoder().encode(JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
    }))
  );

  return payload + "." + await sign(payload, secret);
}

function getCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const item = cookies.split(";")
    .map(x => x.trim())
    .find(x => x.startsWith(name + "="));

  return item ? item.slice(name.length + 1) : null;
}

async function verifySession(request, secret) {
  if (!secret) return false;

  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;
  const expected = await sign(payload, secret);

  if (signature !== expected) return false;

  try {
    const data = JSON.parse(
      new TextDecoder().decode(decodeBase64url(payload))
    );

    return data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

async function dashboard(db) {
  const [
    departments,
    directors,
    tasks,
    results,
    logs,
    finances,
    stats
  ] = await Promise.all([
    db.prepare(
      "SELECT * FROM departments ORDER BY id"
    ).all(),
    db.prepare(
      "SELECT * FROM ai_directors ORDER BY id"
    ).all(),
    db.prepare(`
      SELECT tasks.*, ai_directors.name AS director_name
      FROM tasks
      LEFT JOIN ai_directors ON tasks.assigned_to = ai_directors.id
      ORDER BY tasks.id DESC LIMIT 50
    `).all(),
    db.prepare(`
      SELECT task_results.*, tasks.title
      FROM task_results
      LEFT JOIN tasks ON task_results.task_id = tasks.id
      ORDER BY task_results.id DESC LIMIT 20
    `).all(),
    db.prepare(`
      SELECT * FROM company_logs
      ORDER BY id DESC LIMIT 30
    `).all(),
    db.prepare(`
      SELECT * FROM finances
      ORDER BY id DESC LIMIT 20
    `).all(),
    db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN status='processing' THEN 1 ELSE 0 END) AS processing,
        SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed
      FROM tasks
    `).first()
  ]);

  return {
    company: COMPANY,
    version: VERSION,
    stats: stats || {},
    departments: departments.results || [],
    directors: directors.results || [],
    tasks: tasks.results || [],
    results: results.results || [],
    logs: logs.results || [],
    finances: finances.results || []
  };
}

async function callGemini(env, model, prompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text:
                "Kamu adalah AI profesional di REX AI EMPIRE. " +
                "Jawab dalam bahasa Indonesia yang jelas, akurat, " +
                "terstruktur, realistis, dan dapat ditindaklanjuti. " +
                "Jangan mengarang fakta atau mengaku melakukan tindakan nyata."
            }]
          },
          contents: [{
            role: "user",
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 3000
          }
        }),
        signal: controller.signal
      }
    );

    const raw = await response.text();
    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("Respons API Google tidak dapat dibaca.");
    }

    if (!response.ok) {
      throw new Error(
        data?.error?.message || `Google API error ${response.status}`
      );
    }

    const result = data?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!result) throw new Error("Gemini tidak memberikan hasil.");

    return result;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWithGemini(env, prompt) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY belum dikonfigurasi.");
  }

  let primaryError;

  try {
    return {
      result: await callGemini(env, PRIMARY_MODEL, prompt),
      model: PRIMARY_MODEL,
      provider: "Google Gemini"
    };
  } catch (error) {
    primaryError = error;
  }

  try {
    return {
      result: await callGemini(env, FALLBACK_MODEL, prompt),
      model: FALLBACK_MODEL,
      provider: "Google Gemini"
    };
  } catch (error) {
    throw new Error(
      "Model utama: " + primaryError.message +
      " | Model cadangan: " + error.message
    );
  }
}

async function generateWithDeepSeek(env, prompt) {
  if (!env.DEEPSEEK_API_KEY) {
    throw new Error("DEEPSEEK_API_KEY belum dikonfigurasi di Cloudflare.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + env.DEEPSEEK_API_KEY
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah Chief Technology Officer (CTO) REX AI EMPIRE. " +
              "Jawab dalam bahasa Indonesia yang profesional, akurat, " +
              "terstruktur, realistis, dan dapat ditindaklanjuti. " +
              "Jangan mengarang fakta atau mengaku melakukan tindakan nyata."
          },
          { role: "user", content: prompt }
        ],
        temperature: 0.4,
        max_tokens: 3000,
        stream: false
      }),
      signal: controller.signal
    });

    const raw = await response.text();
    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("Respons API DeepSeek tidak dapat dibaca.");
    }

    if (!response.ok) {
      throw new Error(
        data?.error?.message || "DeepSeek API error " + response.status
      );
    }

    const result = data?.choices?.[0]?.message?.content?.trim();

    if (!result) {
      throw new Error("DeepSeek tidak memberikan hasil.");
    }

    return {
      result,
      model: "deepseek-chat",
      provider: "DeepSeek"
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function createTask(request, env) {
  const body = await request.json();

  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();
  const priority = ["low", "normal", "high"].includes(body.priority)
    ? body.priority
    : "normal";
  const assignedTo = Number(body.assigned_to || 4);

  if (!title) {
    return json({ success: false, message: "Judul tugas wajib diisi." }, 400);
  }

  if (title.length > 180 || description.length > 5000) {
    return json({ success: false, message: "Teks terlalu panjang." }, 400);
  }

  const director = await env.DB.prepare(
    "SELECT id FROM ai_directors WHERE id = ?"
  ).bind(assignedTo).first();

  if (!director) {
    return json({ success: false, message: "Direktur tidak ditemukan." }, 400);
  }

  const result = await env.DB.prepare(`
    INSERT INTO tasks
    (title, description, assigned_to, status, priority)
    VALUES (?, ?, ?, 'pending', ?)
  `).bind(title, description, assignedTo, priority).run();

  await log(env.DB, "Tugas baru dibuat: " + title, "CEO");

  return json({
    success: true,
    message: "Tugas berhasil dibuat dan menunggu persetujuan CEO.",
    task_id: result.meta.last_row_id
  });
}

async function approveTask(env, id, decision) {
  const task = await env.DB.prepare(
    "SELECT * FROM tasks WHERE id = ?"
  ).bind(id).first();

  if (!task) {
    return json({ success: false, message: "Tugas tidak ditemukan." }, 404);
  }

  const status = decision === "approved" ? "approved" : "rejected";

  await env.DB.prepare(
    "UPDATE tasks SET status = ? WHERE id = ?"
  ).bind(status, id).run();

  await env.DB.prepare(`
    INSERT INTO approvals (task_id, decision, notes)
    VALUES (?, ?, ?)
  `).bind(id, decision, "Keputusan CEO").run();

  await log(env.DB, `Tugas #${id} ${status}`, "CEO");

  return json({
    success: true,
    message: decision === "approved"
      ? "Tugas disetujui."
      : "Tugas ditolak."
  });
}

async function runTask(env, id) {
  const task = await env.DB.prepare(`
    SELECT tasks.*, ai_directors.name AS director_name
    FROM tasks
    LEFT JOIN ai_directors ON tasks.assigned_to = ai_directors.id
    WHERE tasks.id = ?
  `).bind(id).first();

  if (!task) {
    return json({ success: false, message: "Tugas tidak ditemukan." }, 404);
  }

  if (!["approved", "failed", "processing"].includes(task.status)) {
    return json({
      success: false,
      message: "Tugas harus disetujui CEO terlebih dahulu."
    }, 400);
  }

  if (task.status === "processing") {
    const lastStart = await env.DB.prepare(`
      SELECT created_at FROM company_logs
      WHERE activity LIKE ?
      ORDER BY id DESC LIMIT 1
    `).bind(`%MULAI TUGAS #${id}%`).first();

    let stale = !lastStart;

    if (lastStart?.created_at) {
      const started = new Date(
        lastStart.created_at.replace(" ", "T") + "Z"
      ).getTime();

      stale = !Number.isFinite(started) ||
        Date.now() - started > 180000;
    }

    if (!stale) {
      return json({
        success: false,
        message: "Tugas masih diproses. Tunggu beberapa saat."
      }, 409);
    }

    await env.DB.prepare(`
      UPDATE tasks SET status = 'failed'
      WHERE id = ? AND status = 'processing'
    `).bind(id).run();
  }

  const claim = await env.DB.prepare(`
    UPDATE tasks SET status = 'processing'
    WHERE id = ? AND status IN ('approved', 'failed')
    RETURNING id
  `).bind(id).first();

  if (!claim) {
    return json({
      success: false,
      message: "Tugas sedang diproses atau statusnya berubah."
    }, 409);
  }

  const useDeepSeek = task.director_name === "DeepSeek";
  const activeProvider = useDeepSeek ? "DeepSeek" : "Google Gemini";

  await log(
    env.DB,
    `MULAI TUGAS #${id}: ${task.title}`,
    activeProvider
  );

  const prompt = `
PERUSAHAAN: ${COMPANY}
DIREKTUR PENANGGUNG JAWAB: ${task.director_name || "Gemini"}
JUDUL: ${task.title}
PRIORITAS: ${task.priority}

DESKRIPSI:
${task.description || "Tidak ada deskripsi."}

Berikan hasil dengan struktur:
1. Ringkasan
2. Analisis
3. Rekomendasi
4. Langkah pelaksanaan
5. Risiko dan batasan
6. Kesimpulan

Gunakan bahasa Indonesia yang profesional dan realistis.
`;

  try {
    const output = useDeepSeek
      ? await generateWithDeepSeek(env, prompt)
      : await generateWithGemini(env, prompt);

    await env.DB.prepare(`
      INSERT INTO task_results (task_id, provider, model, result)
      VALUES (?, ?, ?, ?)
    `).bind(
      id,
      output.provider || activeProvider,
      output.model,
      output.result
    ).run();

    await env.DB.prepare(
      "UPDATE tasks SET status = 'completed' WHERE id = ?"
    ).bind(id).run();

    await log(
      env.DB,
      `TUGAS #${id} selesai menggunakan ${output.provider || activeProvider} (${output.model})`,
      output.provider || activeProvider
    );

    return json({
      success: true,
      message: "Tugas berhasil diselesaikan.",
      model: output.model,
      provider: output.provider || activeProvider,
      result: output.result
    });

  } catch (error) {
    const message = String(error.message || error).slice(0, 1500);

    await env.DB.prepare(
      "UPDATE tasks SET status = 'failed' WHERE id = ?"
    ).bind(id).run();

    await log(
      env.DB,
      `TUGAS #${id} gagal: ${message}`,
      activeProvider
    );

    return json({
      success: false,
      message: "Tugas gagal diproses.",
      error: message
    }, 502);
  }
}

const PAGE = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REX AI EMPIRE</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0b1020;color:#e8ecf5;font-family:Arial,sans-serif}
header{padding:18px;background:#111a30;border-bottom:1px solid #29334b}
h1{margin:0;font-size:22px}
small{color:#98a5bd}
main{max-width:1100px;margin:auto;padding:18px}
.card{background:#141e33;border:1px solid #293650;border-radius:12px;padding:16px;margin-bottom:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}
.stat{font-size:25px;font-weight:bold;margin-top:8px}
input,textarea,select{width:100%;padding:12px;margin:7px 0 12px;background:#0c1528;color:white;border:1px solid #394763;border-radius:8px}
textarea{min-height:90px}
button{padding:11px 15px;border:0;border-radius:8px;background:#3578ef;color:white;font-weight:bold;cursor:pointer;margin:3px}
.secondary{background:#34435d}
.danger{background:#a33b48}
.item{padding:12px 0;border-bottom:1px solid #293650}
.result{white-space:pre-wrap;line-height:1.55;background:#0b1528;padding:12px;border-radius:8px;overflow-wrap:anywhere}
.tag{font-size:12px;color:#a9c7ff}
.hidden{display:none}
#message{margin:10px 0;color:#a9c7ff;white-space:pre-wrap}
</style>
</head>
<body>
<header>
<h1>REX AI EMPIRE</h1>
<small>CEO Control Center · Version ${VERSION}</small>
</header>
<main>
<section id="login" class="card">
<h2>Login CEO</h2>
<input id="password" type="password" placeholder="Password CEO">
<button id="loginButton" type="button">Masuk</button>
<div id="loginMessage"></div>
</section>

<section id="app" class="hidden">
<div class="card">
<b>Dashboard CEO</b>
<button class="secondary" onclick="loadDashboard()">Refresh</button>
<button class="danger" onclick="logout()">Logout</button>
<div id="message"></div>
</div>

<div class="grid" id="stats"></div>

<div class="card">
<h3>Direktur AI</h3>
<div id="directors"></div>
<p class="tag">
DeepSeek aktif untuk direktur Technology. Gemini menangani direktur lainnya.
Claude dan GPT masih berupa struktur organisasi dan belum terhubung ke API.
</p>
</div>

<div class="card">
<h3>Departemen</h3>
<div id="departments"></div>
</div>

<div class="card">
<h3>Buat Tugas Baru</h3>
<input id="title" placeholder="Judul tugas">
<textarea id="description" placeholder="Deskripsi tugas"></textarea>
<label>Direktur</label>
<select id="director"></select>
<label>Prioritas</label>
<select id="priority">
<option value="normal">Normal</option>
<option value="high">Tinggi</option>
<option value="low">Rendah</option>
</select>
<button onclick="createTask()">Buat Tugas</button>
</div>

<div class="card">
<h3>Daftar Tugas</h3>
<div id="tasks"></div>
</div>

<div class="card">
<h3>Hasil AI</h3>
<div id="results"></div>
</div>

<div class="card">
<h3>Keuangan</h3>
<div id="finances"></div>
<p class="tag">Belum terhubung ke rekening atau transaksi bank.</p>
</div>

<div class="card">
<h3>Log Aktivitas</h3>
<div id="logs"></div>
</div>
</section>
</main>

<script>
const el = id => document.getElementById(id);

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json();

  if (!response.ok && !data.message) {
    throw new Error("Permintaan gagal: " + response.status);
  }

  return data;
}

function message(text) {
  el("message").textContent = text || "";
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

async function login() {
  const button = el("loginButton");
  button.disabled = true;
  button.textContent = "Memeriksa...";
  el("loginMessage").textContent = "Menghubungkan ke server...";

  try {
    const data = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ password: el("password").value })
    });

    if (!data.success) {
      throw new Error(data.message || "Login gagal.");
    }

    el("loginMessage").textContent = "Login berhasil.";
    el("login").classList.add("hidden");
    el("app").classList.remove("hidden");
    await loadDashboard();

  } catch (error) {
    el("loginMessage").textContent =
      error.message || "Terjadi kesalahan saat login.";
  } finally {
    button.disabled = false;
    button.textContent = "Masuk";
  }
}

// Event listener login: tombol dan tombol Enter.
document.getElementById("loginButton").addEventListener("click", login);

document.getElementById("password").addEventListener("keydown", function(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    login();
  }
});

async function logout() {
  await api("/api/logout", { method: "POST", body: "{}" });
  location.reload();
}

async function loadDashboard() {
  try {
    const data = await api("/api/dashboard");
    const s = data.stats || {};

    const stats = [
      ["Total Tugas", s.total],
      ["Menunggu", s.pending],
      ["Disetujui", s.approved],
      ["Diproses", s.processing],
      ["Selesai", s.completed],
      ["Gagal", s.failed]
    ];

    el("stats").innerHTML = stats.map(x =>
      '<div class="card"><small>' + x[0] +
      '</small><div class="stat">' + (x[1] || 0) +
      '</div></div>'
    ).join("");

    el("directors").innerHTML = data.directors.map(d =>
      '<div class="item"><b>' + safe(d.name) +
      '</b> — ' + safe(d.role) +
      '<br><small>' + safe(d.department) +
      ' · ' + safe(d.provider) + '</small></div>'
    ).join("");

    el("departments").innerHTML = data.departments.map(d =>
      '<div class="item"><b>' + safe(d.name) +
      '</b><br><small>' + safe(d.description) +
      '</small></div>'
    ).join("");

    el("director").innerHTML = data.directors.map(d =>
      '<option value="' + d.id + '">' +
      safe(d.name) + ' — ' + safe(d.department) +
      '</option>'
    ).join("");

    el("tasks").innerHTML = data.tasks.map(t => {
      let buttons = "";

      if (t.status === "pending") {
        buttons =
          '<button onclick="approve(' + t.id + ')">Setujui</button>' +
          '<button class="danger" onclick="reject(' + t.id + ')">Tolak</button>';
      }

      if (["approved", "failed"].includes(t.status)) {
        buttons =
          '<button onclick="run(' + t.id + ')">Jalankan AI</button>';
      }

      if (t.status === "processing") {
        buttons = "<small>Sedang diproses.</small>";
      }

      return '<div class="item"><b>#' + t.id + " " +
        safe(t.title) + '</b><br><small>' +
        safe(t.director_name || "Belum ditentukan") +
        ' · Prioritas ' + safe(t.priority) +
        ' · Status ' + safe(t.status) +
        '</small><br>' + buttons + '</div>';
    }).join("") || "<small>Belum ada tugas.</small>";

    el("results").innerHTML = data.results.map(r =>
      '<div class="item"><b>' + safe(r.title) +
      '</b><br><small>Provider: ' + safe(r.provider) +
      ' · Model: ' + safe(r.model) +
      '</small><div class="result">' +
      safe(r.result) + '</div></div>'
    ).join("") || "<small>Belum ada hasil AI.</small>";

    el("finances").innerHTML = data.finances.map(f =>
      '<div class="item">' + safe(f.type) +
      ' · Rp ' + Number(f.amount).toLocaleString("id-ID") +
      '<br><small>' + safe(f.description) + '</small></div>'
    ).join("") || "<small>Belum ada catatan keuangan.</small>";

    el("logs").innerHTML = data.logs.map(l =>
      '<div class="item"><small>' + safe(l.created_at) +
      ' · ' + safe(l.actor) + '</small><br>' +
      safe(l.activity) + '</div>'
    ).join("") || "<small>Belum ada aktivitas.</small>";

    message("Dashboard berhasil diperbarui.");

  } catch (error) {
    message(error.message);
  }
}

async function createTask() {
  try {
    const data = await api("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: el("title").value,
        description: el("description").value,
        assigned_to: el("director").value,
        priority: el("priority").value
      })
    });

    message(data.message);
    el("title").value = "";
    el("description").value = "";
    await loadDashboard();

  } catch (error) {
    message(error.message);
  }
}

async function approve(id) {
  try {
    const data = await api("/api/tasks/" + id + "/approve", {
      method: "POST",
      body: "{}"
    });

    message(data.message);
    await loadDashboard();

  } catch (error) {
    message(error.message);
  }
}

async function reject(id) {
  try {
    const data = await api("/api/tasks/" + id + "/reject", {
      method: "POST",
      body: "{}"
    });

    message(data.message);
    await loadDashboard();

  } catch (error) {
    message(error.message);
  }
}

async function run(id) {
  message("AI sedang mengerjakan tugas. Mohon tunggu...");

  try {
    const data = await api("/api/tasks/" + id + "/run", {
      method: "POST",
      body: "{}"
    });

    if (!data.success) {
      message(data.message + (data.error ? "\n" + data.error : ""));
    } else {
      message("Tugas selesai menggunakan " + data.provider + " / " + data.model);
    }

    await loadDashboard();

  } catch (error) {
    message("Terjadi kesalahan: " + error.message);
    await loadDashboard();
  }
}

(async function start() {
  try {
    const session = await api("/api/session");

    if (session.authenticated) {
      el("login").classList.add("hidden");
      el("app").classList.remove("hidden");
      await loadDashboard();
    }
  } catch {}
})();
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      if (path === "/health" && method === "GET") {
        await initialize(env.DB);

        const directorCount = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM ai_directors"
        ).first();

        const departmentCount = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM departments"
        ).first();

        return json({
          company: COMPANY,
          status: (env.GEMINI_API_KEY && env.DEEPSEEK_API_KEY)
            ? "online"
            : "configuration_incomplete",
          version: VERSION,
          database: true,
          gemini_key: !!env.GEMINI_API_KEY,
          deepseek_key: !!env.DEEPSEEK_API_KEY,
          directors: directorCount.total,
          departments: departmentCount.total
        });
      }

      if (path === "/" && method === "GET") {
        await initialize(env.DB);
        return html(PAGE);
      }

      if (path === "/api/login" && method === "POST") {
        if (!env.CEO_PASSWORD || !env.SESSION_SECRET) {
          return json({
            success: false,
            message: "CEO_PASSWORD atau SESSION_SECRET belum dikonfigurasi."
          }, 500);
        }

        const body = await request.json();

        if (body.password !== env.CEO_PASSWORD) {
          return json({
            success: false,
            message: "Password CEO salah."
          }, 401);
        }

        const token = await createSession(env.SESSION_SECRET);

        return json({ success: true }, 200, {
          "Set-Cookie":
            SESSION_COOKIE + "=" + token +
            "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=" +
            SESSION_SECONDS
        });
      }

      if (path === "/api/logout" && method === "POST") {
        return json({ success: true }, 200, {
          "Set-Cookie":
            SESSION_COOKIE +
            "=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
        });
      }

      if (path === "/api/session" && method === "GET") {
        return json({
          authenticated: await verifySession(request, env.SESSION_SECRET)
        });
      }

      if (!(await verifySession(request, env.SESSION_SECRET))) {
        return json({
          success: false,
          message: "Akses CEO ditolak. Silakan login."
        }, 401);
      }

      await initialize(env.DB);

      if (path === "/api/dashboard" && method === "GET") {
        return json(await dashboard(env.DB));
      }

      if (path === "/api/tasks" && method === "POST") {
        return await createTask(request, env);
      }

      const approvalMatch = path.match(
        /^\/api\/tasks\/(\d+)\/(approve|reject)$/
      );

      if (approvalMatch && method === "POST") {
        const id = Number(approvalMatch[1]);
        const decision = approvalMatch[2] === "approve"
          ? "approved"
          : "rejected";

        return await approveTask(env, id, decision);
      }

      const runMatch = path.match(/^\/api\/tasks\/(\d+)\/run$/);

      if (runMatch && method === "POST") {
        return await runTask(env, Number(runMatch[1]));
      }

      return json({
        success: false,
        message: "Endpoint tidak ditemukan."
      }, 404);

    } catch (error) {
      return json({
        success: false,
        message: "Terjadi kesalahan server.",
        error: String(error.message || error).slice(0, 1000)
      }, 500);
    }
  }
};
