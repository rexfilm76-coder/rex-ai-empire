
const VERSION = "2.1.0";
const MODEL = "gemini-3.8-flash";
const COOKIE = "rex_ceo_session";
const SESSION_SECONDS = 28800;

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extra
    }
  });
}

function page(content) {
  return new Response(content, {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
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
    "HMAC", key, new TextEncoder().encode(value)
  );
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

async function createSession(secret) {
  const payload = btoa(JSON.stringify({
    role: "CEO",
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  }));
  return payload + "." + await sign(payload, secret);
}

async function checkSession(request, secret) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(new RegExp(COOKIE + "=([^;]+)"));
  if (!match) return false;

  const parts = match[1].split(".");
  if (parts.length !== 2) return false;

  if (await sign(parts[0], secret) !== parts[1]) return false;

  try {
    const data = JSON.parse(atob(parts[0]));
    return data.role === "CEO" && data.exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

const LOGIN = `<!DOCTYPE html>
<html lang="id"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REX AI EMPIRE Login</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f1f5f9;font-family:Arial;display:grid;place-items:center;min-height:100vh;padding:20px;color:#172033}
.card{background:white;padding:28px;border-radius:14px;width:100%;max-width:380px}
input,button{width:100%;padding:13px;margin-top:12px;border-radius:8px;font-size:15px}
input{border:1px solid #cbd5e1}button{border:0;background:#1d4ed8;color:white;font-weight:bold}
#error{color:#dc2626;font-size:13px}
</style></head>
<body><div class="card">
<h2>REX AI EMPIRE</h2><p>CEO Control Center</p>
<form id="login">
<input id="password" type="password" placeholder="Password CEO" required>
<button>Masuk Dashboard</button><p id="error"></p>
</form></div>
<script>
document.getElementById("login").onsubmit=async e=>{
e.preventDefault();
const r=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:document.getElementById("password").value})});
const d=await r.json();
if(d.success)location.href="/";
else document.getElementById("error").textContent=d.message;
};
</script></body></html>`;

const DASHBOARD = `<!DOCTYPE html>
<html lang="id"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REX AI EMPIRE</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;color:#172033;font-family:Arial,sans-serif}
header{background:white;padding:18px 5%;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0}
main{max-width:1100px;margin:25px auto;padding:0 16px}
h1{font-size:23px}h2{font-size:18px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
.card{background:white;padding:17px;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:15px}
.number{font-size:26px;font-weight:bold;margin-top:8px}
.muted{color:#64748b;font-size:13px}
button{background:#1d4ed8;color:white;border:0;border-radius:7px;padding:10px 13px;cursor:pointer;margin:3px}
.danger{background:#dc2626}
input,textarea,select{width:100%;padding:11px;border:1px solid #cbd5e1;border-radius:7px;margin:6px 0 12px;font:inherit}
textarea{min-height:90px}
.item{border-top:1px solid #e2e8f0;padding:13px 0}
.status{font-size:12px;color:#475569;margin:5px 0}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f8fafc;padding:12px;border-radius:8px;font:13px Arial}
</style></head>
<body>
<header>
<div><b>REX AI EMPIRE</b><div class="muted">CEO Control Center</div></div>
<button class="danger" onclick="logout()">Keluar</button>
</header>
<main>
<h1>Dashboard CEO</h1>
<p class="muted">Pusat kendali operasional Multi-AI Company</p>

<div class="grid">
<div class="card"><div class="muted">Direktur AI</div><div class="number" id="dc">-</div></div>
<div class="card"><div class="muted">Divisi</div><div class="number" id="dp">-</div></div>
<div class="card"><div class="muted">Total Tugas</div><div class="number" id="tc">-</div></div>
<div class="card"><div class="muted">Menunggu Persetujuan</div><div class="number" id="ac">-</div></div>
</div>

<section class="card">
<h2>Buat Tugas Baru</h2>
<form id="taskForm">
<label>Judul tugas</label>
<input id="title" required>
<label>Deskripsi tugas</label>
<textarea id="description" required></textarea>
<label>Direktur AI</label>
<select id="director"></select>
<label>Prioritas</label>
<select id="priority">
<option value="normal">Normal</option>
<option value="high">Tinggi</option>
<option value="urgent">Mendesak</option>
</select>
<button>Buat Tugas</button>
</form>
</section>

<section class="card"><h2>Direktur AI</h2><div id="directors"></div></section>
<section class="card"><h2>Persetujuan CEO</h2><div id="approvals"></div></section>
<section class="card"><h2>Daftar Tugas</h2><div id="tasks"></div></section>
<section class="card"><h2>Hasil AI</h2><div id="results"></div></section>
<section class="card"><h2>Divisi Perusahaan</h2><div id="departments"></div></section>
</main>

<script>
async function api(path,options={}){
const r=await fetch(path,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
const d=await r.json();
if(r.status===401){location.href="/login";throw new Error("Sesi berakhir");}
if(!r.ok||d.success===false)throw new Error(d.message||"Permintaan gagal");
return d;
}
function esc(s){
return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function error(e){alert(e.message||"Terjadi kesalahan");}

async function load(){
try{
const d=await api("/api/dashboard");
const directors=d.directors||[];
const departments=d.departments||[];
const tasks=d.tasks||[];
const approvals=d.approvals||[];
const results=d.results||[];

document.getElementById("dc").textContent=directors.length;
document.getElementById("dp").textContent=departments.length;
document.getElementById("tc").textContent=tasks.length;
document.getElementById("ac").textContent=approvals.filter(x=>x.decision==="pending").length;

document.getElementById("director").innerHTML=directors.map(x=>
'<option value="'+x.id+'">'+esc(x.name)+' - '+esc(x.role)+'</option>'
).join("");

document.getElementById("directors").innerHTML=directors.map(x=>
'<div class="item"><b>'+esc(x.name)+'</b><div class="muted">'+esc(x.role)+' | '+esc(x.department)+' | '+esc(x.provider)+'</div></div>'
).join("")||"Belum ada direktur.";

document.getElementById("departments").innerHTML=departments.map(x=>
'<div class="item"><b>'+esc(x.name)+'</b><div class="muted">'+esc(x.description)+'</div></div>'
).join("")||"Belum ada divisi.";

document.getElementById("approvals").innerHTML=approvals.map(x=>
'<div class="item"><b>'+esc(x.title)+'</b><div class="status">Status: '+esc(x.decision)+'</div>'+
(x.decision==="pending"?
'<button onclick="decision('+x.id+',\\'approved\\')">Setujui</button><button class="danger" onclick="decision('+x.id+',\\'rejected\\')">Tolak</button>':"")+
'</div>'
).join("")||"Tidak ada persetujuan.";

document.getElementById("tasks").innerHTML=tasks.map(x=>
'<div class="item"><b>'+esc(x.title)+'</b><div class="muted">'+esc(x.description)+'</div>'+
'<div class="status">Status: '+esc(x.status)+' | Prioritas: '+esc(x.priority)+'</div>'+
(["pending","processing","failed"].includes(x.status)?
'<button onclick="runTask('+x.id+')">'+(x.status==="processing"?"Coba Ulang":"Jalankan AI")+'</button>':"")+
'</div>'
).join("")||"Belum ada tugas.";

document.getElementById("results").innerHTML=results.map(x=>
'<div class="item"><b>Tugas #'+x.task_id+' | '+esc(x.provider)+' ('+esc(x.model)+')</b><pre>'+esc(x.result)+'</pre></div>'
).join("")||"Belum ada hasil AI.";

}catch(e){error(e);}
}

document.getElementById("taskForm").onsubmit=async e=>{
e.preventDefault();
try{
await api("/api/tasks",{method:"POST",body:JSON.stringify({
title:document.getElementById("title").value,
description:document.getElementById("description").value,
assigned_to:Number(document.getElementById("director").value),
priority:document.getElementById("priority").value
})});
e.target.reset();
await load();
alert("Tugas dibuat. Silakan periksa Persetujuan CEO.");
}catch(e){error(e);}
};

async function decision(id,decisionValue){
try{
await api("/api/approvals/"+id,{method:"POST",body:JSON.stringify({decision:decisionValue})});
await load();
}catch(e){error(e);}
}

async function runTask(id){
if(!confirm("Jalankan tugas ini menggunakan Gemini?"))return;
try{
const d=await api("/api/tasks/"+id+"/run",{method:"POST",body:"{}"});
await load();
alert("Gemini berhasil menyelesaikan tugas dan hasilnya sudah disimpan.");
}catch(e){error(e);await load();}
}

async function logout(){
await fetch("/api/logout",{method:"POST"});
location.href="/login";
}
load();
</script></body></html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    try {
      if (method === "GET" && url.pathname === "/health") {
        return json({
          company: "REX AI EMPIRE",
          status: "online",
          version: VERSION,
          database: !!env.DB,
          gemini_key: !!env.GEMINI_API_KEY
        });
      }

      if (method === "GET" && url.pathname === "/login") {
        return page(LOGIN);
      }

      if (method === "POST" && url.pathname === "/api/login") {
        if (!env.CEO_PASSWORD || !env.SESSION_SECRET) {
          return json({ success: false, message: "Konfigurasi login belum lengkap." }, 500);
        }

        const body = await request.json();
        if (body.password !== env.CEO_PASSWORD) {
          return json({ success: false, message: "Password CEO salah." }, 401);
        }

        const token = await createSession(env.SESSION_SECRET);
        return json({ success: true }, 200, {
          "Set-Cookie": `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_SECONDS}`
        });
      }

      if (method === "POST" && url.pathname === "/api/logout") {
        return json({ success: true }, 200, {
          "Set-Cookie": `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`
        });
      }

      const valid = env.SESSION_SECRET &&
        await checkSession(request, env.SESSION_SECRET);

      if (url.pathname.startsWith("/api/") &&
          url.pathname !== "/api/login" && !valid) {
        return json({ success: false, message: "Akses CEO ditolak. Silakan login." }, 401);
      }

      if (method === "GET" && url.pathname === "/") {
        return valid ? page(DASHBOARD) : Response.redirect(url.origin + "/login", 302);
      }

      if (!env.DB) {
        return json({ success: false, message: "Database D1 belum terhubung." }, 500);
      }

      if (method === "GET" && url.pathname === "/api/dashboard") {
        const [directors, departments, tasks, approvals, results] = await Promise.all([
          env.DB.prepare("SELECT * FROM ai_directors ORDER BY id").all(),
          env.DB.prepare("SELECT * FROM departments ORDER BY id").all(),
          env.DB.prepare("SELECT * FROM tasks ORDER BY id DESC LIMIT 50").all(),
          env.DB.prepare("SELECT a.id,a.task_id,a.decision,a.notes,t.title FROM approvals a LEFT JOIN tasks t ON t.id=a.task_id ORDER BY a.id DESC LIMIT 50").all(),
          env.DB.prepare("SELECT * FROM task_results ORDER BY id DESC LIMIT 30").all()
        ]);

        return json({
          success: true,
          directors: directors.results,
          departments: departments.results,
          tasks: tasks.results,
          approvals: approvals.results,
          results: results.results
        });
      }

      if (method === "POST" && url.pathname === "/api/tasks") {
        const body = await request.json();

        if (!body.title || !body.description || !body.assigned_to) {
          return json({ success: false, message: "Judul, deskripsi, dan direktur wajib diisi." }, 400);
        }

        const director = await env.DB.prepare(
          "SELECT id FROM ai_directors WHERE id=?"
        ).bind(body.assigned_to).first();

        if (!director) {
          return json({ success: false, message: "Direktur tidak ditemukan." }, 404);
        }

        const result = await env.DB.prepare(
          "INSERT INTO tasks (title,description,assigned_to,status,priority) VALUES (?,?,?,'pending_approval',?)"
        ).bind(
          String(body.title).slice(0, 200),
          String(body.description).slice(0, 5000),
          body.assigned_to,
          ["normal","high","urgent"].includes(body.priority) ? body.priority : "normal"
        ).run();

        const id = result.meta.last_row_id;

        await env.DB.prepare(
          "INSERT INTO approvals (task_id,decision,notes) VALUES (?,'pending','Menunggu persetujuan CEO')"
        ).bind(id).run();

        await env.DB.prepare(
          "INSERT INTO company_logs (activity,actor) VALUES (?,?)"
        ).bind("Tugas baru dibuat: " + body.title, "CEO").run();

        return json({ success: true, task_id: id });
      }

      const approvalMatch = url.pathname.match(/^\/api\/approvals\/(\d+)$/);

      if (method === "POST" && approvalMatch) {
        const id = Number(approvalMatch[1]);
        const body = await request.json();

        if (!["approved","rejected"].includes(body.decision)) {
          return json({ success: false, message: "Keputusan tidak valid." }, 400);
        }

        const approval = await env.DB.prepare(
          "SELECT task_id,decision FROM approvals WHERE id=?"
        ).bind(id).first();

        if (!approval) {
          return json({ success: false, message: "Persetujuan tidak ditemukan." }, 404);
        }

        if (approval.decision !== "pending") {
          return json({ success: false, message: "Persetujuan sudah diproses." }, 409);
        }

        await env.DB.batch([
          env.DB.prepare("UPDATE approvals SET decision=?,notes=? WHERE id=?")
            .bind(body.decision, "Keputusan CEO", id),
          env.DB.prepare("UPDATE tasks SET status=? WHERE id=?")
            .bind(body.decision === "approved" ? "pending" : "rejected", approval.task_id),
          env.DB.prepare("INSERT INTO company_logs (activity,actor) VALUES (?,?)")
            .bind("Persetujuan tugas #" + approval.task_id + ": " + body.decision, "CEO")
        ]);

        return json({ success: true });
      }

      const runMatch = url.pathname.match(/^\/api\/tasks\/(\d+)\/run$/);

      if (method === "POST" && runMatch) {
        if (!env.GEMINI_API_KEY) {
          return json({ success: false, message: "GEMINI_API_KEY tidak ditemukan." }, 500);
        }

        const id = Number(runMatch[1]);

        const task = await env.DB.prepare(
          "SELECT t.*,d.name AS director_name,d.role,d.department FROM tasks t LEFT JOIN ai_directors d ON d.id=t.assigned_to WHERE t.id=?"
        ).bind(id).first();

        if (!task) {
          return json({ success: false, message: "Tugas tidak ditemukan." }, 404);
        }

        if (!["pending","processing","failed"].includes(task.status)) {
          return json({
            success: false,
            message: "Tugas harus disetujui CEO sebelum dijalankan."
          }, 409);
        }

        const existing = await env.DB.prepare(
          "SELECT id FROM task_results WHERE task_id=? LIMIT 1"
        ).bind(id).first();

        if (existing) {
          return json({
            success: false,
            message: "Hasil tugas ini sudah tersimpan. Tidak perlu dijalankan ulang."
          }, 409);
        }

        await env.DB.prepare(
          "UPDATE tasks SET status='processing' WHERE id=?"
        ).bind(id).run();

        const prompt = `
Kamu adalah ${task.director_name || "Gemini"}, dengan jabatan ${task.role || "AI Director"} di divisi ${task.department || "perusahaan"} pada REX AI EMPIRE.

Kerjakan tugas berikut secara profesional, akurat, dan praktis.
Jawab dalam Bahasa Indonesia.
Jangan mengaku melakukan tindakan nyata yang belum dilakukan.
Jika data tidak tersedia, jelaskan keterbatasannya.

JUDUL TUGAS:
${task.title}

DESKRIPSI TUGAS:
${task.description}

Berikan hasil yang terstruktur, jelas, dan dapat ditindaklanjuti.
`;

        try {
          const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": env.GEMINI_API_KEY
              },
              body: JSON.stringify({
                model: MODEL,
                input: prompt
              })
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data.error?.message ||
              data.message ||
              "Gemini API menolak permintaan. HTTP " + response.status
            );
          }

          let output = "";

          if (typeof data.output_text === "string") {
            output = data.output_text;
          }

          if (!output && Array.isArray(data.steps)) {
            for (const step of data.steps) {
              if (step.type === "model_output" && Array.isArray(step.content)) {
                for (const part of step.content) {
                  if (part.type === "text" && part.text) {
                    output += part.text + "\n";
                  }
                }
              }
            }
          }

          if (data.status && data.status !== "completed") {
            throw new Error(
              "Status Gemini: " + data.status +
              ". Interaksi belum selesai. ID: " + (data.id || "tidak tersedia")
            );
          }

          if (!output.trim()) {
            throw new Error("Gemini tidak memberikan teks hasil. Periksa status dan respons API.");
          }

          await env.DB.batch([
            env.DB.prepare(
              "INSERT INTO task_results (task_id,provider,model,result) VALUES (?,?,?,?)"
            ).bind(id, "Gemini", MODEL, output.slice(0, 50000)),
            env.DB.prepare(
              "UPDATE tasks SET status='completed' WHERE id=?"
            ).bind(id),
            env.DB.prepare(
              "INSERT INTO company_logs (activity,actor) VALUES (?,?)"
            ).bind("Tugas #" + id + " selesai dikerjakan Gemini", task.director_name || "Gemini")
          ]);

          return json({
            success: true,
            task_id: id,
            status: "completed",
            result: output
          });

        } catch (error) {
          await env.DB.prepare(
            "UPDATE tasks SET status='failed' WHERE id=?"
          ).bind(id).run();

          return json({
            success: false,
            status: "failed",
            message: error.message
          }, 502);
        }
      }

      return json({ success: false, message: "Endpoint tidak ditemukan." }, 404);

    } catch (error) {
      return json({
        success: false,
        message: "Kesalahan server: " + error.message
      }, 500);
    }
  }
};
