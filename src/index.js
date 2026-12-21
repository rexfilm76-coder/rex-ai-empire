
const VERSION = "1.1.0";
const COOKIE_NAME = "rex_ceo_session";
const SESSION_DURATION = 8 * 60 * 60;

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

  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function verify(token, secret) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;
  const expected = await sign(payload, secret);
  if (signature !== expected) return false;

  try {
    const data = JSON.parse(atob(payload));
    return data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function response(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function cookie(request) {
  const value = request.headers.get("Cookie") || "";
  const item = value.split(";").map(x => x.trim())
    .find(x => x.startsWith(COOKIE_NAME + "="));
  return item ? item.slice(COOKIE_NAME.length + 1) : "";
}

function html(content, status = 200) {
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
button{border:0;background:#1d4ed8;color:white;padding:10px 15px;border-radius:8px;cursor:pointer}
main{max-width:1150px;margin:30px auto;padding:0 20px}
h2{font-size:19px;margin:28px 0 14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}
.card{background:white;padding:19px;border:1px solid #e5e7eb;border-radius:12px}
.label{font-size:13px;color:#667085}
.value{font-size:26px;font-weight:bold;margin-top:9px}
.list{background:white;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden}
.row{padding:15px 18px;border-bottom:1px solid #eee;font-size:14px}
.row:last-child{border:0}
.muted{color:#667085;font-size:13px}
.status{display:inline-block;background:#f2f4f7;color:#475467;padding:5px 9px;border-radius:20px;font-size:12px}
#error{color:#b42318}
@media(max-width:500px){header{padding:15px}main{margin:20px auto}}
</style>
</head>
<body>
<header>
<div><h1>REX AI EMPIRE</h1><small>CEO Control Center</small></div>
<button id="logout">Keluar</button>
</header>
<main>
<p id="error"></p>
<h2>Ringkasan Perusahaan</h2>
<div class="grid" id="stats"></div>
<h2>Direktur AI</h2>
<div class="grid" id="directors"></div>
<h2>Divisi Perusahaan</h2>
<div class="list" id="departments"></div>
<h2>Aktivitas Terbaru</h2>
<div class="list" id="logs"></div>
</main>
<script>
async function load(){
 try{
  const r=await fetch("/api/dashboard");
  if(r.status===401){location.href="/";return;}
  const d=await r.json();
  if(!d.success)throw new Error(d.message||"Gagal memuat data");
  const s=d.stats;
  document.getElementById("stats").innerHTML=[
   ["Direktur AI",s.directors],
   ["Divisi",s.departments],
   ["Total Tugas",s.tasks],
   ["Menunggu Persetujuan",s.approvals],
   ["Catatan Keuangan",s.finances]
  ].map(x=>'<div class="card"><div class="label">'+x[0]+'</div><div class="value">'+x[1]+'</div></div>').join("");
  document.getElementById("directors").innerHTML=d.directors.map(x=>
   '<div class="card"><b>'+esc(x.name)+'</b><p class="muted">'+esc(x.role)+'</p><p>'+esc(x.department)+'</p><span class="status">'+esc(x.status)+'</span></div>'
  ).join("")||'<div class="card">Belum ada direktur.</div>';
  document.getElementById("departments").innerHTML=d.departments.map(x=>
   '<div class="row"><b>'+esc(x.name)+'</b><p class="muted">'+esc(x.description||"")+'</p></div>'
  ).join("")||'<div class="row">Belum ada divisi.</div>';
  document.getElementById("logs").innerHTML=d.logs.map(x=>
   '<div class="row">'+esc(x.activity)+'<p class="muted">'+esc(x.actor||"System")+' · '+esc(x.created_at)+'</p></div>'
  ).join("")||'<div class="row">Belum ada aktivitas.</div>';
 }catch(e){document.getElementById("error").textContent=e.message;}
}
function esc(v){
 return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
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
      return response({
        success: false,
        status: "configuration_incomplete",
        database: !!env.DB,
        CEO_PASSWORD: !!env.CEO_PASSWORD,
        SESSION_SECRET: !!env.SESSION_SECRET
      }, 500);
    }

    if (url.pathname === "/health") {
      return response({
        company: "REX AI EMPIRE",
        status: "online",
        version: VERSION,
        database: true
      });
    }

    if (url.pathname === "/" && method === "GET") {
      const valid = await verify(cookie(request), env.SESSION_SECRET);
      return valid
        ? Response.redirect(url.origin + "/dashboard", 302)
        : html(loginPage);
    }

    if (url.pathname === "/api/login" && method === "POST") {
      try {
        const body = await request.json();
        if (typeof body.password !== "string" ||
            body.password.length > 200 ||
            body.password !== env.CEO_PASSWORD) {
          return response({ success: false, message: "Password salah." }, 401);
        }

        const payload = btoa(JSON.stringify({
          exp: Math.floor(Date.now() / 1000) + SESSION_DURATION
        }));
        const token = payload + "." + await sign(payload, env.SESSION_SECRET);

        return response({ success: true }, 200, {
          "Set-Cookie": COOKIE_NAME + "=" + token +
            "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=" + SESSION_DURATION
        });
      } catch {
        return response({ success: false, message: "Permintaan tidak valid." }, 400);
      }
    }

    if (url.pathname === "/api/logout" && method === "POST") {
      return response({ success: true }, 200, {
        "Set-Cookie": COOKIE_NAME + "=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
      });
    }

    const valid = await verify(cookie(request), env.SESSION_SECRET);

    if (url.pathname === "/dashboard" && method === "GET") {
      return valid ? html(dashboardPage) : Response.redirect(url.origin + "/", 302);
    }

    if (url.pathname.startsWith("/api/") && !valid) {
      return response({ success: false, message: "Akses CEO diperlukan." }, 401);
    }

    if (url.pathname === "/api/dashboard" && method === "GET") {
      try {
        const [directors, departments, tasks, approvals, finances, logs] =
          await Promise.all([
            env.DB.prepare("SELECT id,name,role,department,provider,status FROM ai_directors ORDER BY id").all(),
            env.DB.prepare("SELECT id,name,description FROM departments ORDER BY id").all(),
            env.DB.prepare("SELECT COUNT(*) AS total FROM tasks").first(),
            env.DB.prepare("SELECT COUNT(*) AS total FROM approvals WHERE decision='pending'").first(),
            env.DB.prepare("SELECT COUNT(*) AS total FROM finances").first(),
            env.DB.prepare("SELECT activity,actor,created_at FROM company_logs ORDER BY id DESC LIMIT 10").all()
          ]);

        return response({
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
          logs: logs.results
        });
      } catch {
        return response({
          success: false,
          message: "Gagal membaca database. Periksa tabel D1."
        }, 500);
      }
    }

    return response({ success: false, message: "Endpoint tidak ditemukan." }, 404);
  }
};
