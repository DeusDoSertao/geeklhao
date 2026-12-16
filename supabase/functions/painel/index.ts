// Função "painel" do geeklhão (Supabase Edge Function).
// Confere quem está logado e, só se for o e-mail do admin, lê ou salva as matérias no GitHub.
// Segredos (Edge Functions > Secrets): GITHUB_TOKEN (chave do GitHub, só do repositório geeklhao) e ADMIN_EMAIL.
// Nenhuma senha passa por aqui: a senha é conferida pelo login do Supabase.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { encodeBase64, decodeBase64 } from "jsr:@std/encoding@1/base64";

const REPO = "DeusDoSertao/geeklhao";
const BRANCH = "main";
const ARQ = "dados/noticias.json";
const ORIGENS = ["https://geeklhao.com.br", "http://geeklhao.com.br", "https://www.geeklhao.com.br"];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(o) ? o : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const resp = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

async function gh(path: string, init: RequestInit = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    ...init,
    headers: {
      "Authorization": `Bearer ${Deno.env.get("GITHUB_TOKEN")}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "geeklhao-painel",
      ...(init.headers ?? {}),
    },
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

const ID = /^[a-z0-9-]+$/;
const PUB = /^\d\d\/\d\d\/\d{4} \d{1,2}h$/;
function validar(d: any): string | null {
  if (!d || !Array.isArray(d.noticias) || !Array.isArray(d.agenda)) return "formato inválido";
  const ids = new Set<string>();
  for (const n of d.noticias) {
    if (!n || typeof n.t !== "string" || !n.t.trim()) return "tem matéria sem título";
    if (typeof n.id !== "string" || !ID.test(n.id)) return `endereço inválido em "${n.t}"`;
    if (ids.has(n.id)) return `endereço repetido: ${n.id}`;
    ids.add(n.id);
    if (typeof n.pub !== "string" || !PUB.test(n.pub)) return `data de publicação inválida em "${n.t}" (use 16/12/2026 18h)`;
    if (typeof n.p !== "string" || !n.p.trim()) return `falta o resumo em "${n.t}"`;
    if (n.img && !/^(https:\/\/|\/imagens\/)/.test(n.img)) return `foto inválida em "${n.t}"`;
    for (const s of n.s ?? []) if (!/^https?:\/\//.test(s?.link ?? "")) return `fonte com link inválido em "${n.t}"`;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return resp(req, 405, { erro: "método não permitido" });

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return resp(req, 401, { erro: "faça login" });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data, error } = await sb.auth.getUser(jwt);
  const admin = (Deno.env.get("ADMIN_EMAIL") ?? "").trim().toLowerCase();
  if (error || !data?.user?.email || !admin || data.user.email.toLowerCase() !== admin) return resp(req, 403, { erro: "sem permissão" });

  let body: any;
  try { body = await req.json(); } catch { return resp(req, 400, { erro: "pedido inválido" }); }

  if (body.acao === "ler") {
    const r = await gh(`contents/${ARQ}?ref=${BRANCH}`);
    if (!r.ok) return resp(req, 502, { erro: "não consegui ler do GitHub", status: r.status });
    const txt = new TextDecoder().decode(decodeBase64(String(r.j.content).replace(/\n/g, "")));
    return resp(req, 200, { dados: JSON.parse(txt), sha: r.j.sha });
  }

  if (body.acao === "salvar") {
    const erro = validar(body.dados);
    if (erro) return resp(req, 400, { erro });
    const txt = JSON.stringify(body.dados, null, 1) + "\n";
    const r = await gh(`contents/${ARQ}`, {
      method: "PUT",
      body: JSON.stringify({ message: "painel: atualiza matérias", content: encodeBase64(new TextEncoder().encode(txt)), sha: body.sha, branch: BRANCH }),
    });
    if (r.status === 409 || r.status === 422) return resp(req, 409, { erro: "as matérias mudaram enquanto você editava. Recarregue o painel e faça de novo." });
    if (!r.ok) return resp(req, 502, { erro: "não consegui salvar no GitHub", status: r.status });
    return resp(req, 200, { ok: true, sha: r.j.content?.sha });
  }

  if (body.acao === "foto") {
    const nome = String(body.nome ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.]+/g, "-");
    const m = nome.match(/^(.{1,60})\.(jpe?g|png|webp)$/);
    if (!m) return resp(req, 400, { erro: "a foto tem que ser jpg, png ou webp" });
    const b64 = String(body.base64 ?? "");
    if (b64.length > 5_600_000) return resp(req, 400, { erro: "foto grande demais (máximo 4 MB)" });
    const caminho = `imagens/${Date.now()}-${m[1]}.${m[2]}`;
    const r = await gh(`contents/${caminho}`, { method: "PUT", body: JSON.stringify({ message: "painel: nova foto", content: b64, branch: BRANCH }) });
    if (!r.ok) return resp(req, 502, { erro: "não consegui enviar a foto", status: r.status });
    return resp(req, 200, { ok: true, caminho: "/" + caminho });
  }

  return resp(req, 400, { erro: "ação desconhecida" });
});
