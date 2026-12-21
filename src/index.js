
const VERSION = "3.0.0";
const COMPANY = "REX AI EMPIRE";
const MODEL = "gemini-4-hydrogen";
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

const HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REX AI EMPIRE</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0b1020;color:#e8ecf7;font-family:Arial,sans-serif}
header{padding:18px 20px;background:#121a30;border-bottom:1px solid #26324d;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
h1{font-size:20px;margin:0;color:#fff}
h2{font-size:18px;margin:0 0 14px}
main{max-width:1100px;margin:auto;padding:20px}
.panel,.card{background:#121a30;border:1px solid #26324d;border-radius:12px;padding:16px;margin-bottom:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.stat{font-size:25px;font-weight:bold;margin-top:8px}
.muted{color:#9eabc5;font-size:13px}
input,textarea,select{width:100%;padding:12px;margin:7px 0 12px;background:#0b1020;border:1px solid #354361;border-radius:8px;color:white;font-size:14px}
textarea{min-height:95px;resize:vertical}
button{padding:11px 14px;border:0;border-radius:8px;background:#5269e8;color:white;font-weight:bold;cursor:pointer;margin:3px}
button.secondary{background:#354361}
button.danger{background:#a83b4c}
button:disabled{opacity:.5;cursor:wait}
.hidden{display:none!important}
.row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.item{padding:12px 0;border-bottom:1px solid #26324d}
.badge{font-size:11px;background:#263653;padding:5px 8px;border-radius:20px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0b1020;padding:12px;border-radius:8px;color:#dce5ff;font-size:13px}
#login{max-width:420px;margin:12vh auto;padding:20px}
#notice{padding:10px;color:#cbd7ff}
</style>
</head>
<body>
<header>
  <h1>REX AI EMPIRE <span class="muted">v3.0.0</span></h1>
  <div id="headerActions" class="hidden">
    <span class="muted">CEO Dashboard</span>
    <button class="secondary" onclick="logout()">Keluar</button>
  </div>
</header>

<section id="login" class="panel">
  <h2>Login CEO</h2>
  <p class="muted">Masuk ke pusat kendali REX AI EMPIRE.</p>
  <input id="password" type="password" placeholder="Password CEO">
  <button onclick="login()">Masuk</button>
  <div id="loginMessage" class="muted"></div>
</section>

<main id="app" class="hidden">
  <div id="notice" class="muted"></div>

  <section class="grid">
    <div class="card"><div class="muted">Departemen</div><div class="stat" id="departmentCount">0</div></div>
    <div class="card"><div class="muted">Direktur AI</div><div class="stat" id="directorCount">0</div></div>
    <div class="card"><div class="muted">Total Tugas</div><div class="stat" id="taskCount">0</div></div>
    <div class="card"><div class="muted">Menunggu Persetujuan</div><div class="stat" id="approvalCount">0</div></div>
  </section>

  <section class="panel">
    <h2>Direktur AI</h2>
    <div id="directors" class="grid"></div>
    <p class="muted">Catatan: pada versi ini, pemrosesan tugas dilakukan oleh Gemini. Claude, DeepSeek, dan GPT masih berupa direktur struktural dan belum terhubung ke API masing-masing.</p>
  </section>

  <section class="panel">
    <h2>Buat Tugas Baru</h2>
    <label>Judul tugas</label>
    <input id="taskTitle" maxlength="180" placeholder="Contoh: Analisis peluang bisnis digital">
    <label>Deskripsi / instruksi</label>
    <textarea id="taskDescription" maxlength="10000" placeholder="Jelaskan pekerjaan yang harus dilakukan AI..."></textarea>
    <label>Prioritas</label>
    <select id="taskPriority">
      <option value="normal">Normal</option>
      <option value="high">Tinggi</option>
      <option value="urgent">Mendesak</option>
    </select>
    <label>Direktur penanggung jawab</label>
    <select id="taskDirector"></select>
    <button onclick="createTask()">Buat Tugas</button>
  </section>

  <section class="panel">
    <div class="row"><h2>Daftar Tugas</h2><button class="secondary" onclick="loadDashboard()">Muat Ulang</button></div>
    <div id="tasks"></div>
  </section>

  <section class="panel">
    <h2>Hasil AI</h2>
    <div id="results"><p class="muted">Belum ada hasil.</p></div>
  </section>

  <section class="panel">
    <h2>Log Aktivitas</h2>
    <div id="logs"></div>
  </section>
</main>

<script>
async function api(path, options={}) {
  const response = await fetch(path, {
    ...options,
    headers: {"Content-Type":"application/json",...(options.headers||{})}
  });
  const data = await response.json().catch(()=>({success:false,message:"Respons server tidak valid"}));
  if (!response.ok || data.success === false) throw new Error(data.message || "Permintaan gagal");
  return data;
}
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}
function showApp() {
  document.getElementById("login").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");
  document.getElementById("headerActions").classList.remove("hidden");
}
function showLogin() {
  document.getElementById("login").classList.remove("hidden");
  document.getElementById("app").classList.add("hidden");
  document.getElementById("headerActions").classList.add("hidden");
}
async function login() {
  const password = document.getElementById("password").value;
  const message = document.getElementById("loginMessage");
  message.textContent = "Memeriksa akses...";
  try {
    await api("/api/login",{method:"POST",body:JSON.stringify({password})});
    document.getElementById("password").value = "";
    showApp();
    await loadDashboard();
  } catch(e) { message.textContent = e.message; }
}
async function logout() {
  try { await api("/api/logout",{method:"POST",body:"{}"}); } catch(e) {}
  showLogin();
}
function statusLabel(status) {
  const labels = {
    pending:"Menunggu persetujuan",approved:"Disetujui",processing:"Diproses",
    completed:"Selesai",failed:"Gagal",rejected:"Ditolak"
  };
  return labels[status] || status;
}
async function loadDashboard() {
  const notice = document.getElementById("notice");
  notice.textContent = "Memuat data perusahaan...";
  try {
    const d = await api("/api/dashboard");
    document.getElementById("departmentCount").textContent = d.departments.length;
    document.getElementById("directorCount").textContent = d.directors.length;
    document.getElementById("taskCount").textContent = d.tasks.length;
    document.getElementById("approvalCount").textContent = d.tasks.filter(t=>t.status==="pending").length;

    document.getElementById("directors").innerHTML = d.directors.map(x =>
      '<div class="card"><b>'+esc(x.name)+'</b><p class="muted">'+esc(x.role)+'</p><span class="badge">'+esc(x.department)+'</span><p class="muted">Provider: '+esc(x.provider)+'</p></div>'
    ).join("");

    document.getElementById("taskDirector").innerHTML = d.directors.map(x =>
      '<option value="'+x.id+'">'+esc(x.name)+' — '+esc(x.role)+'</option>'
    ).join("");

    document.getElementById("tasks").innerHTML = d.tasks.length ? d.tasks.map(t =>
      '<div class="item"><div class="row"><b>#'+t.id+' — '+esc(t.title)+'</b><span class="badge">'+esc(statusLabel(t.status))+'</span></div>'+
      '<p class="muted">'+esc(t.description)+'</p><p class="muted">Direktur: '+esc(t.director_name||"Belum ditentukan")+' | Prioritas: '+esc(t.priority)+'</p>'+
      (t.status==="pending" ? '<button onclick="approveTask('+t.id+')">Setujui</button><button class="danger" onclick="rejectTask('+t.id+')">Tolak</button>' : '')+
      (t.status==="approved"||t.status==="failed"||t.status==="processing" ? '<button onclick="runTask('+t.id+',this)">Jalankan / Ulangi</button>' : '')+
      '</div>'
    ).join("") : '<p class="muted">Belum ada tugas.</p>';

    document.getElementById("results").innerHTML = d.results.length ? d.results.map(r =>
      '<div class="item"><b>Tugas #'+r.task_id+' — '+esc(r.title||"")+'</b><p class="muted">'+esc(r.model)+' | '+esc(r.created_at)+'</p><pre>'+esc(r.result)+'</pre></div>'
    ).join("") : '<p class="muted">Belum ada hasil AI.</p>';

    document.getElementById("logs").innerHTML = d.logs.length ? d.logs.map(l =>
      '<div class="item"><span>'+esc(l.activity)+'</span><p class="muted">'+esc(l.actor||"System")+' | '+esc(l.created_at)+'</p></div>'
    ).join("") : '<p class="muted">Belum ada aktivitas.</p>';

    notice.textContent = "Dashboard berhasil diperbarui.";
  } catch(e) {
    notice.textContent = e.message;
    if (e.message.toLowerCase().includes("akses") || e.message.toLowerCase().includes("login")) showLogin();
  }
}
async function createTask() {
  const title = document.getElementById("taskTitle").value.trim();
  const description = document.getElementById("taskDescription").value.trim();
  const assigned_to = Number(document.getElementById("taskDirector").value);
  const priority = document.getElementById("taskPriority").value;
  if (!title || !description) return alert("Judul dan deskripsi wajib diisi.");
  try {
    await api("/api/tasks",{method:"POST",body:JSON.stringify({title,description,assigned_to,priority})});
    document.getElementById("taskTitle").value = "";
    document.getElementById("taskDescription").value = "";
    alert("Tugas dibuat. Silakan setujui sebelum menjalankan AI.");
    await loadDashboard();
  } catch(e) { alert(e.message); }
}
async function approveTask(id) {
  if (!confirm("Setujui tugas #"+id+"?")) return;
  try {
    await api("/api/tasks/"+id+"/approve",{method:"POST",body:"{}"});
    await loadDashboard();
  } catch(e) { alert(e.message); }
}
async function rejectTask(id) {
  if (!confirm("Tolak tugas #"+id+"?")) return;
  try {
    await api("/api/tasks/"+id+"/reject",{method:"POST",body:"{}"});
    await loadDashboard();
  } catch(e) { alert(e.message); }
}
async function runTask(id, button) {
  if (!confirm("Jalankan tugas #"+id+" menggunakan Gemini?")) return;
  if(button) button.disabled = true;
  document.getElementById("notice").textContent = "Gemini sedang memproses tugas. Mohon tunggu...";
  try {
    const result = await api("/api/tasks/"+id+"/run",{method:"POST",body:"{}"});
    alert("Tugas selesai. Hasil sudah disimpan.");
    await loadDashboard();
  } catch(e) {
    alert("Pemrosesan gagal: "+e.message);
    await loadDashboard();
  } finally { if(button) button.disabled = false; }
}
(async()=>{
  try {
    await api("/api/session");
    showApp();
    await loadDashboard();
  } catch(e) { showLogin(); }
})();
</script>
</body>
</html>`;

function json(data, status=200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
  });
}
function getCookie(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  const found = cookie.split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="));
  return found ? decodeURIComponent(found.slice(name.length+1)) : "";
}
function base64url(bytes) {
  let binary = "";
  for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    {name:"HMAC",hash:"SHA-256"}, false, ["sign"]
  );
  return base64url(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value)));
}
async function createSession(secret) {
  const payload = String(Date.now());
  return payload+"."+await sign(payload,secret);
}
async function validSession(request, secret) {
  const token = getCookie(request,SESSION_COOKIE);
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const timestamp = Number(parts[0]);
  if (!Number.isFinite(timestamp) || Date.now()-timestamp > SESSION_SECONDS*1000 || timestamp > Date.now()+60000) return false;
  return (await sign(parts[0],secret)) === parts[1];
}
function cookieHeader(value, maxAge) {
  return SESSION_COOKIE+"="+encodeURIComponent(value)+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age="+maxAge;
}
async function bodyJson(request) {
  try { return await request.json(); } catch { return {}; }
}
async function log(db, activity, actor="CEO") {
  await db.prepare("INSERT INTO company_logs (activity,actor) VALUES (?,?)").bind(activity,actor).run();
}
async function initialize(db) {
  for (const [name,description] of DEPARTMENTS) {
    await db.prepare("INSERT INTO departments (name,description) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM departments WHERE name=?)")
      .bind(name,description,name).run();
  }
  for (const [name,role,department,provider] of DIRECTORS) {
    await db.prepare("INSERT INTO ai_directors (name,role,department,provider,status) SELECT ?,?,?,?,'active' WHERE NOT EXISTS (SELECT 1 FROM ai_directors WHERE name=?)")
      .bind(name,role,department,provider,name).run();
  }
}
async function dashboard(db) {
  const [departments,directors,tasks,results,logs] = await Promise.all([
    db.prepare("SELECT * FROM departments ORDER BY id").all(),
    db.prepare("SELECT * FROM ai_directors ORDER BY id").all(),
    db.prepare("SELECT tasks.*, ai_directors.name AS director_name FROM tasks LEFT JOIN ai_directors ON tasks.assigned_to=ai_directors.id ORDER BY tasks.id DESC LIMIT 100").all(),
    db.prepare("SELECT task_results.*, tasks.title FROM task_results LEFT JOIN tasks ON tasks.id=task_results.task_id ORDER BY task_results.id DESC LIMIT 30").all(),
    db.prepare("SELECT * FROM company_logs ORDER BY id DESC LIMIT 30").all()
  ]);
  return {
    departments:departments.results||[],
    directors:directors.results||[],
    tasks:tasks.results||[],
    results:results.results||[],
    logs:logs.results||[]
  };
}
async function generateWithGemini(env, prompt) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/"+MODEL+":generateContent";
  const response = await fetch(url,{
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
    body:JSON.stringify({
      systemInstruction:{parts:[{text:"Kamu adalah asisten analisis profesional untuk REX AI EMPIRE. Jawab dalam Bahasa Indonesia yang jelas, terstruktur, realistis, dan berorientasi tindakan. Jangan mengarang data. Jelaskan asumsi dan risiko."}]},
      contents:[{role:"user",parts:[{text:prompt}]}],
      generationConfig:{temperature:0.4,maxOutputTokens:4096}
    }),
    signal:AbortSignal.timeout(90000)
  });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) {
    const message = data?.error?.message || ("Gemini API mengembalikan HTTP "+response.status);
    throw new Error(message.slice(0,700));
  }
  const output = (data.candidates||[])
    .flatMap(c=>c.content?.parts||[])
    .map(p=>p.text||"")
    .join("\n").trim();
  if (!output) throw new Error("Gemini tidak mengembalikan teks. Periksa kuota, akses model, atau respons API.");
  return output;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method==="GET" && path==="/") {
      return new Response(HTML,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
    }
    if (method==="GET" && path==="/health") {
      return json({
        company:COMPANY,status:"online",version:VERSION,
        database:!!env.DB,gemini_key:!!env.GEMINI_API_KEY
      });
    }
    if (!env.DB) return json({success:false,message:"Database D1 belum terhubung."},500);
    if (!env.CEO_PASSWORD || !env.SESSION_SECRET) {
      return json({success:false,message:"Secret CEO_PASSWORD atau SESSION_SECRET belum diatur."},500);
    }

    try {
      await initialize(env.DB);

      if (method==="POST" && path==="/api/login") {
        const body = await bodyJson(request);
        if (typeof body.password!=="string" || body.password!==env.CEO_PASSWORD) {
          return json({success:false,message:"Password CEO salah."},401);
        }
        const token = await createSession(env.SESSION_SECRET);
        return new Response(JSON.stringify({success:true}),{
          headers:{
            "Content-Type":"application/json",
            "Set-Cookie":cookieHeader(token,SESSION_SECONDS),
            "Cache-Control":"no-store"
          }
        });
      }
      if (method==="POST" && path==="/api/logout") {
        return new Response(JSON.stringify({success:true}),{
          headers:{
            "Content-Type":"application/json",
            "Set-Cookie":cookieHeader("",0),
            "Cache-Control":"no-store"
          }
        });
      }
      if (method==="GET" && path==="/api/session") {
        if (!(await validSession(request,env.SESSION_SECRET))) {
          return json({success:false,message:"Akses CEO ditolak. Silakan login."},401);
        }
        return json({success:true});
      }

      if (!(await validSession(request,env.SESSION_SECRET))) {
        return json({success:false,message:"Akses CEO ditolak. Silakan login."},401);
      }

      if (method==="GET" && path==="/api/dashboard") {
        return json({success:true,...await dashboard(env.DB)});
      }

      if (method==="POST" && path==="/api/tasks") {
        const body = await bodyJson(request);
        const title = String(body.title||"").trim();
        const description = String(body.description||"").trim();
        const assigned = Number(body.assigned_to);
        const priority = ["normal","high","urgent"].includes(body.priority) ? body.priority : "normal";
        if (!title || !description) return json({success:false,message:"Judul dan deskripsi wajib diisi."},400);
        if (title.length>180 || description.length>10000) return json({success:false,message:"Judul atau deskripsi terlalu panjang."},400);
        const director = await env.DB.prepare("SELECT id FROM ai_directors WHERE id=?").bind(assigned).first();
        if (!director) return json({success:false,message:"Direktur tidak ditemukan."},400);
        const inserted = await env.DB.prepare("INSERT INTO tasks (title,description,assigned_to,status,priority) VALUES (?,?,?,'pending',?)")
          .bind(title,description,assigned,priority).run();
        const taskId = inserted.meta?.last_row_id;
        if (taskId) {
          await env.DB.prepare("INSERT INTO approvals (task_id,decision,notes) VALUES (?,'pending','Menunggu persetujuan CEO')")
            .bind(taskId).run();
        }
        await log(env.DB,"Tugas baru dibuat: "+title);
        return json({success:true,message:"Tugas dibuat dan menunggu persetujuan CEO.",task_id:taskId});
      }

      const approveMatch = path.match(/^\/api\/tasks\/(\d+)\/(approve|reject)$/);
      if (method==="POST" && approveMatch) {
        const id = Number(approveMatch[1]);
        const action = approveMatch[2];
        const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(id).first();
        if (!task) return json({success:false,message:"Tugas tidak ditemukan."},404);
        if (task.status!=="pending") return json({success:false,message:"Tugas ini sudah diputuskan atau sedang diproses."},409);
        const decision = action==="approve" ? "approved" : "rejected";
        const status = action==="approve" ? "approved" : "rejected";
        await env.DB.prepare("UPDATE tasks SET status=? WHERE id=?").bind(status,id).run();
        await env.DB.prepare("UPDATE approvals SET decision=?,notes=? WHERE task_id=?")
          .bind(decision,action==="approve"?"Disetujui CEO":"Ditolak CEO",id).run();
        await log(env.DB,"Tugas #"+id+" "+(action==="approve"?"disetujui":"ditolak")+" oleh CEO");
        return json({success:true,message:"Keputusan berhasil disimpan."});
      }

      const runMatch = path.match(/^\/api\/tasks\/(\d+)\/run$/);
      if (method==="POST" && runMatch) {
        const id = Number(runMatch[1]);
        const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(id).first();
        if (!task) return json({success:false,message:"Tugas tidak ditemukan."},404);
        if (!env.GEMINI_API_KEY) return json({success:false,message:"Secret GEMINI_API_KEY belum diatur."},500);
        if (!["approved","failed","processing"].includes(task.status)) {
          return json({success:false,message:"Tugas harus disetujui CEO sebelum dijalankan."},409);
        }
        const approval = await env.DB.prepare("SELECT decision FROM approvals WHERE task_id=? ORDER BY id DESC LIMIT 1").bind(id).first();
        if (!approval || approval.decision!=="approved") {
          return json({success:false,message:"Persetujuan CEO tidak ditemukan."},403);
        }
        const lock = await env.DB.prepare("UPDATE tasks SET status='processing' WHERE id=? AND status IN ('approved','failed','processing')").bind(id).run();
        if (!lock.success) return json({success:false,message:"Tidak dapat mengunci tugas untuk diproses."},409);
        await log(env.DB,"Gemini mulai mengerjakan tugas #"+id);
        try {
          const prompt =
            "Nama perusahaan: "+COMPANY+
            "\nJudul tugas: "+task.title+
            "\nPrioritas: "+task.priority+
            "\nDeskripsi tugas:\n"+task.description+
            "\n\nBuat hasil kerja yang lengkap dan dapat ditindaklanjuti. Sertakan ringkasan, analisis, langkah praktis, risiko, dan kesimpulan bila relevan.";
          const result = await generateWithGemini(env,prompt);
          await env.DB.prepare("INSERT INTO task_results (task_id,provider,model,result) VALUES (?,'Gemini',?,?)")
            .bind(id,MODEL,result).run();
          await env.DB.prepare("UPDATE tasks SET status='completed' WHERE id=?").bind(id).run();
          await log(env.DB,"Tugas #"+id+" berhasil diselesaikan oleh Gemini");
          return json({success:true,message:"Tugas selesai.",task_id:id,result});
        } catch(error) {
          await env.DB.prepare("UPDATE tasks SET status='failed' WHERE id=?").bind(id).run();
          await log(env.DB,"Tugas #"+id+" gagal: "+String(error.message||error).slice(0,250));
          return json({success:false,message:String(error.message||"Pemrosesan Gemini gagal").slice(0,700)},502);
        }
      }

      return json({success:false,message:"Endpoint tidak ditemukan."},404);
    } catch(error) {
      return json({success:false,message:"Kesalahan server: "+String(error.message||error).slice(0,500)},500);
    }
  }
};
