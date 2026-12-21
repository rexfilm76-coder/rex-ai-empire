
const VERSION = "1.2.0";
const COOKIE = "rex_ceo_session";
const SESSION_DURATION = 8 * 60 * 60;

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const result = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(value)
  );
  return btoa(String.fromCharCode(...new Uint8Array(result)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function verify(token, secret) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (await sign(payload, secret) !== signature) return false;
  try {
    return JSON.parse(atob(payload)).exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function getCookie(request) {
  const value = request.headers.get("Cookie") || "";
  const item = value.split(";").map(x => x.trim())
    .find(x => x.startsWith(COOKIE + "="));
  return item ? item.slice(COOKIE.length + 1) : "";
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function page(content, status = 200) {
  return new Response(content, {
    status,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

const loginPage = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REX AI EMPIRE — CEO Login</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f3f5f8;color:#182230;font-family:Arial,sans-serif;min-height:100vh;display:grid;place-items:center;padding:20px}
.card{background:white;padding:32px;border-radius:16px;width:100%;max-width:390px;box-shadow:0 8px 35px #18223012}
h1{font-size:23px;margin:0 0 8px}
p{color:#667085;font-size:14px;line-height:1.5}
input,button{width:100%;padding:13px;border-radius:9px;font-size:15px}
input{border:1px solid #d0d5dd;margin:15px 0}
button{background:#1d4ed8;color:white;border:0;font-weight:bold;cursor:pointer}
#error{color:#b42318}
</style>
</head>
<body>
<div class="card">
<h1>REX AI EMPIRE</h1>
<p>CEO Control Center<br>Masuk menggunakan password CEO.</p>
<form id="form">
<input id="password" type="password" placeholder="Password CEO" required>
<button>Login CEO</button>
</form>
<p id="error"></p>
</div>
<script>
document.getElementById("form").addEventListener("submit",async e=>{
 e.preventDefault();
 const error=document.getElementById("error");
 error.textContent="Memproses...";
 try{
  const r=await fetch("/api/login",{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({password:document.getElementById("password").value})
  });
  const d=await r.json();
  if(d.success) location.href="/dashboard";
  else error.textContent=d.message||"Login gagal";
 }catch(e){error.textContent="Koneksi server gagal";}
});
</script>
</body>
</html>`;

const dashboardPage = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REX AI EMPIRE — CEO Dashboard</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f4f6f9;color:#182230;font-family:Arial,sans-serif}
header{background:white;border-bottom:1px solid #e5e7eb;padding:18px 5%;display:flex;justify-content:space-between;align-items:center;gap:12px}
header h1{font-size:19px;margin:0}
header small{color:#667085}
main{max-width:1150px;margin:28px auto;padding:0 20px}
h2{font-size:19px;margin:28px 0 14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}
.card,.panel{background:white;padding:19px;border:1px solid #e5e7eb;border-radius:12px}
.label,.muted{font-size:13px;color:#667085}
.value{font-size:26px;font-weight:bold;margin-top:9px}
button{border:0;background:#1d4ed8;color:white;padding:10px 14px;border-radius:8px;cursor:pointer}
button:disabled{opacity:.5;cursor:not-allowed}
input,select,textarea{width:100%;padding:11px;border:1px solid #d0d5dd;border-radius:8px;margin:7px 0 14px;font:inherit}
textarea{min-height:85px;resize:vertical}
label{font-size:13px;font-weight:bold}
.formgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.list{background:white;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden}
.row{padding:15px 18px;border-bottom:1px solid #eee;font-size:14px}
.row:last-child{border:0}
.status{display:inline-block;background:#f2f4f7;color:#475467;padding:5px 9px;border-radius:20px;font-size:12px}
.actions{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.approve{background:#15803d}
.reject{background:#b42318}
.secondary{background:#475467}
#message{font-size:14px;margin:12px 0}
#error{color:#b42318}
@media(max-width:550px){.formgrid{grid-template-columns:1fr}header{padding:15px}main{margin:20px auto}}
</style>
</head>
<body>
<header>
<div><h1>REX AI EMPIRE</h1><small>CEO Control Center · v1.2.0</small></div>
<button id="logout">Keluar</button>
</header>
<main>
<p id="error"></p>
<h2>Ringkasan Perusahaan</h2>
<div class="grid" id="stats"></div>

<h2>Direktur AI</h2>
<div class="grid" id="directors"></div>

<h2>Buat Tugas Baru</h2>
<div class="panel">
<form id="taskForm">
<label>Judul tugas</label>
<input id="title" maxlength="150" required placeholder="Contoh: Buat analisis peluang bisnis">
<label>Deskripsi tugas</label>
<textarea id="description" maxlength="3000" placeholder="Jelaskan hasil yang diharapkan..."></textarea>
<div class="formgrid">
<div>
<label>Direktur yang ditugaskan</label>
<select id="director" required></select>
</div>
<div>
<label>Prioritas</label>
<select id="priority">
<option value="normal">Normal</option>
<option value="high">Tinggi</option>
<option value="urgent">Mendesak</option>
</select>
</div>
</div>
<button id="createButton">Kirim untuk Persetujuan CEO</button>
<p id="message"></p>
</form>
</div>

<h2>Persetujuan CEO</h2>
<div class="list" id="approvals"></div>

<h2>Daftar Tugas</h2>
<div class="list" id="tasks"></div>

<h2>Divisi Perusahaan</h2>
<div class="list" id="departments"></div>

<h2>Aktivitas Terbaru</h2>
<div class="list" id="logs"></div>
</main>

<script>
let directorsData=[];
function esc(v){
 return String(v??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[c]));
}
function statusText(s){
 const names={
 inactive:"Belum terhubung",
 pending_approval:"Menunggu persetujuan",
 pending:"Menunggu dikerjakan",
 approved:"Disetujui",
 rejected:"Ditolak",
 completed:"Selesai",
 processing:"Diproses"
 };
 return names[s]||s;
}
async function api(path,options={}){
 const r=await fetch(path,options);
 if(r.status===401){location.href="/";throw new Error("Sesi berakhir");}
 const d=await r.json();
 if(!r.ok||d.success===false)throw new Error(d.message||"Permintaan gagal");
 return d;
}
async function load(){
 try{
  const d=await api("/api/dashboard");
  const s=d.stats;
  document.getElementById("stats").innerHTML=[
   ["Direktur AI",s.directors],
   ["Divisi",s.departments],
   ["Total Tugas",s.tasks],
   ["Menunggu Persetujuan",s.approvals],
   ["Catatan Keuangan",s.finances]
  ].map(x=>'<div class="card"><div class="label">'+x[0]+'</div><div class="value">'+x[1]+'</div></div>').join("");

  directorsData=d.directors;
  document.getElementById("directors").innerHTML=d.directors.map(x=>
   '<div class="card"><b>'+esc(x.name)+'</b><p class="muted">'+esc(x.role)+'</p><p>'+esc(x.department)+'</p><span class="status">'+esc(statusText(x.status))+'</span></div>'
  ).join("")||'<div class="card">Belum ada direktur.</div>';

  document.getElementById("director").innerHTML=d.directors.map(x=>
   '<option value="'+x.id+'">'+esc(x.name)+' — '+esc(x.role)+'</option>'
  ).join("");

  document.getElementById("approvals").innerHTML=d.approvals.map(x=>
   '<div class="row"><b>'+esc(x.title)+'</b><p class="muted">Direktur: '+esc(x.director_name)+' · Prioritas: '+esc(x.priority)+'</p><p>'+esc(x.description||"Tidak ada deskripsi")+'</p><span class="status">Menunggu persetujuan</span><div class="actions"><button class="approve" data-approval="'+x.approval_id+'" data-decision="approve">Setujui</button><button class="reject" data-approval="'+x.approval_id+'" data-decision="reject">Tolak</button></div></div>'
  ).join("")||'<div class="row">Tidak ada persetujuan yang menunggu.</div>';

  document.getElementById("tasks").innerHTML=d.tasks_list.map(x=>
   '<div class="row"><b>'+esc(x.title)+'</b><p class="muted">Direktur: '+esc(x.director_name||"Belum ditentukan")+' · Prioritas: '+esc(x.priority)+'</p><p>'+esc(x.description||"")+'</p><span class="status">'+esc(statusText(x.status))+'</span></div>'
  ).join("")||'<div class="row">Belum ada tugas.</div>';

  document.getElementById("departments").innerHTML=d.departments.map(x=>
   '<div class="row"><b>'+esc(x.name)+'</b><p class="muted">'+esc(x.description||"")+'</p></div>'
  ).join("")||'<div class="row">Belum ada divisi.</div>';

  document.getElementById("logs").innerHTML=d.logs.map(x=>
   '<div class="row">'+esc(x.activity)+'<p class="muted">'+esc(x.actor||"System")+' · '+esc(x.created_at)+'</p></div>'
  ).join("")||'<div class="row">Belum ada aktivitas.</div>';
  document.getElementById("error").textContent="";
 }catch(e){document.getElementById("error").textContent=e.message;}
}

document.getElementById("taskForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const button=document.getElementById("createButton");
 const message=document.getElementById("message");
 button.disabled=true;
 message.textContent="Mengirim tugas...";
 try{
  await api("/api/tasks",{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({
    title:document.getElementById("title").value,
    description:document.getElementById("description").value,
    assigned_to:Number(document.getElementById("director").value),
    priority:document.getElementById("priority").value
   })
  });
  e.target.reset();
  message.textContent="Tugas berhasil dikirim untuk persetujuan CEO.";
  await load();
 }catch(err){message.textContent=err.message;}
 finally{button.disabled=false;}
});

document.getElementById("approvals").addEventListener("click",async e=>{
 const button=e.target.closest("button[data-approval]");
 if(!button)return;
 const id=button.dataset.approval;
 const decision=button.dataset.decision;
 if(!confirm(decision==="approve"?"Setujui tugas ini?":"Tolak tugas ini?"))return;
 button.disabled=true;
 try{
  await api("/api/approvals/"+id,{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({decision})
  });
  await load();
 }catch(err){
  document.getElementById("error").textContent=err.message;
  button.disabled=false;
 }
});

document.getElementById("logout").onclick=async()=>{
 await fetch("/api/logout",{method:"POST"});
 location.href="/";
};
load();
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    if (!env.DB || !env.CEO_PASSWORD || !env.SESSION_SECRET) {
      return json({
        success: false,
        status: "configuration_incomplete",
        database: !!env.DB,
        CEO_PASSWORD: !!env.CEO_PASSWORD,
        SESSION_SECRET: !!env.SESSION_SECRET
      }, 500);
    }

    if (url.pathname === "/health" && method === "GET") {
      return json({
        company: "REX AI EMPIRE",
        status: "online",
        version: VERSION,
        database: true
      });
    }

    if (url.pathname === "/" && method === "GET") {
      const valid = await verify(getCookie(request), env.SESSION_SECRET);
      return valid
        ? Response.redirect(url.origin + "/dashboard", 302)
        : page(loginPage);
    }

    if (url.pathname === "/api/login" && method === "POST") {
      try {
        const body = await request.json();
        if (typeof body.password !== "string" ||
            body.password.length > 200 ||
            body.password !== env.CEO_PASSWORD) {
          return json({ success: false, message: "Password salah." }, 401);
        }

        const payload = btoa(JSON.stringify({
          exp: Math.floor(Date.now() / 1000) + SESSION_DURATION
        }));
        const token = payload + "." + await sign(payload, env.SESSION_SECRET);

        return json({ success: true }, 200, {
          "Set-Cookie": COOKIE + "=" + token +
            "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=" + SESSION_DURATION
        });
      } catch {
        return json({ success: false, message: "Permintaan tidak valid." }, 400);
      }
    }

    if (url.pathname === "/api/logout" && method === "POST") {
      return json({ success: true }, 200, {
        "Set-Cookie": COOKIE + "=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
      });
    }

    const valid = await verify(getCookie(request), env.SESSION_SECRET);

    if (url.pathname === "/dashboard" && method === "GET") {
      return valid ? page(dashboardPage) : Response.redirect(url.origin + "/", 302);
    }

    if (url.pathname.startsWith("/api/") && !valid) {
      return json({ success: false, message: "Akses CEO diperlukan." }, 401);
    }

    if (url.pathname === "/api/dashboard" && method === "GET") {
      try {
        const [directors, departments, tasks, approvals, finances, logs,
          taskList, approvalList] = await Promise.all([
          env.DB.prepare("SELECT id,name,role,department,provider,status FROM ai_directors ORDER BY id").all(),
          env.DB.prepare("SELECT id,name,description FROM departments ORDER BY id").all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM tasks").first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM approvals WHERE decision='pending'").first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM finances").first(),
          env.DB.prepare("SELECT activity,actor,created_at FROM company_logs ORDER BY id DESC LIMIT 10").all(),
          env.DB.prepare("SELECT t.id,t.title,t.description,t.status,t.priority,d.name AS director_name FROM tasks t LEFT JOIN ai_directors d ON t.assigned_to=d.id ORDER BY t.id DESC LIMIT 50").all(),
          env.DB.prepare("SELECT a.id AS approval_id,t.id AS task_id,t.title,t.description,t.priority,d.name AS director_name FROM approvals a JOIN tasks t ON a.task_id=t.id LEFT JOIN ai_directors d ON t.assigned_to=d.id WHERE a.decision='pending' ORDER BY a.id DESC").all()
        ]);

        return json({
          success: true,
          stats: {
            directors: directors.results.length,
            departments: departments.results.length,
            tasks: tasks.total,
            approvals: approvals.total,
            finances: finances.total
          },
          directors: directors.results,
          departments: departments.results,
          logs: logs.results,
          tasks_list: taskList.results,
          approvals: approvalList.results
        });
      } catch (e) {
        return json({
          success: false,
          message: "Gagal membaca database. Periksa tabel D1."
        }, 500);
      }
    }

    if (url.pathname === "/api/tasks" && method === "POST") {
      try {
        const body = await request.json();
        const title = typeof body.title === "string" ? body.title.trim() : "";
        const description = typeof body.description === "string" ? body.description.trim() : "";
        const assignedTo = Number(body.assigned_to);
        const priority = body.priority;

        if (!title || title.length > 150 || description.length > 3000) {
          return json({ success: false, message: "Judul atau deskripsi tidak valid." }, 400);
        }
        if (!Number.isInteger(assignedTo) || assignedTo < 1) {
          return json({ success: false, message: "Pilih direktur AI yang valid." }, 400);
        }
        if (!["normal", "high", "urgent"].includes(priority)) {
          return json({ success: false, message: "Prioritas tidak valid." }, 400);
        }

        const director = await env.DB.prepare(
          "SELECT id FROM ai_directors WHERE id=?"
        ).bind(assignedTo).first();

        if (!director) {
          return json({ success: false, message: "Direktur AI tidak ditemukan." }, 404);
        }

        const result = await env.DB.prepare(
          "INSERT INTO tasks (title,description,assigned_to,status,priority) VALUES (?,?,?,'pending_approval',?)"
        ).bind(title, description, assignedTo, priority).run();

        const taskId = result.meta.last_row_id;

        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO approvals (task_id,decision,notes) VALUES (?,'pending','Menunggu keputusan CEO')"
          ).bind(taskId),
          env.DB.prepare(
            "INSERT INTO company_logs (activity,actor) VALUES (?,?)"
          ).bind("Tugas baru dibuat: " + title, "CEO")
        ]);

        return json({
          success: true,
          message: "Tugas berhasil dibuat dan menunggu persetujuan CEO.",
          task_id: taskId
        }, 201);
      } catch {
        return json({ success: false, message: "Gagal membuat tugas." }, 500);
      }
    }

    if (url.pathname.startsWith("/api/approvals/") && method === "POST") {
      try {
        const id = Number(url.pathname.split("/").pop());
        if (!Number.isInteger(id) || id < 1) {
          return json({ success: false, message: "ID persetujuan tidak valid." }, 400);
        }

        const body = await request.json();
        if (!["approve", "reject"].includes(body.decision)) {
          return json({ success: false, message: "Keputusan tidak valid." }, 400);
        }

        const decision = body.decision === "approve" ? "approved" : "rejected";
        const approval = await env.DB.prepare(
          "SELECT id,task_id FROM approvals WHERE id=? AND decision='pending'"
        ).bind(id).first();

        if (!approval) {
          return json({ success: false, message: "Persetujuan tidak ditemukan atau sudah diproses." }, 404);
        }

        const taskStatus = decision === "approved" ? "pending" : "rejected";
        const note = typeof body.notes === "string" ? body.notes.slice(0,500) : "";

        await env.DB.batch([
          env.DB.prepare(
            "UPDATE approvals SET decision=?,notes=? WHERE id=? AND decision='pending'"
          ).bind(decision, note || (decision === "approved" ? "Disetujui CEO" : "Ditolak CEO"), id),
          env.DB.prepare(
            "UPDATE tasks SET status=? WHERE id=?"
          ).bind(taskStatus, approval.task_id),
          env.DB.prepare(
            "INSERT INTO company_logs (activity,actor) VALUES (?,?)"
          ).bind("Tugas #" + approval.task_id + " " + (decision === "approved" ? "disetujui" : "ditolak"), "CEO")
        ]);

        return json({
          success: true,
          message: decision === "approved"
            ? "Tugas disetujui. Tugas menunggu integrasi eksekusi AI."
            : "Tugas berhasil ditolak."
        });
      } catch {
        return json({ success: false, message: "Gagal memproses persetujuan." }, 500);
      }
    }

    return json({ success: false, message: "Endpoint tidak ditemukan." }, 404);
  }
};
