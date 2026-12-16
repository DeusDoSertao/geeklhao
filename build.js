// Gera uma página de verdade pra cada matéria (materia/<id>/index.html), o sitemap.xml e o robots.txt.
// As matérias e a agenda ficam em dados/noticias.json (é o que o painel /admin edita).
// O build copia esses dados pro index.html e gera o resto. Rodar: node build.js
// (no GitHub ele roda sozinho a cada mudança, pelo .github/workflows/build.yml)
const fs=require('fs'),path=require('path');
const SITE='https://geeklhao.com.br';
const root=__dirname;
const dadosPath=path.join(root,'dados','noticias.json');
if(fs.existsSync(dadosPath)){
 const dados=JSON.parse(fs.readFileSync(dadosPath,'utf8'));
 const str=v=>String(v??'').trim();
 const news=(dados.noticias||[]).map(n=>{const o={id:str(n.id),t:str(n.t),p:str(n.p)};
  const c=(n.c||[]).map(str).filter(Boolean);if(c.length)o.c=c;
  o.tag=str(n.tag);o.pub=str(n.pub);if(str(n.d))o.d=str(n.d);if(str(n.big))o.big=str(n.big);
  if(str(n.img))o.img=str(n.img);if(str(n.cr))o.cr=str(n.cr);
  o.s=(n.s||[]).filter(x=>x&&str(x.link)).map(x=>[str(x.nome)||'fonte',str(x.link)]);
  if(o.img&&!/^(https:\/\/|\/imagens\/)/.test(o.img))throw new Error('a foto precisa ser um link https:// ou um arquivo enviado pelo painel, na matéria '+o.id);
  for(const x of o.s)if(!/^https?:\/\//.test(x[1]))throw new Error('fonte com link inválido na matéria '+o.id);
  return o});
 const quando=pub=>{const m=String(pub).match(/(\d\d)\/(\d\d)\/(\d{4})(?:\s+(\d{1,2})h)?/);return m?Number(m[3]+m[2]+m[1]+String(m[4]||0).padStart(2,'0')):0};
 news.sort((a,b)=>quando(b.pub)-quando(a.pub));
 const agenda=(dados.agenda||[]).map(a=>[str(a.quando),str(a.nome),str(a.onde)]);
 let h=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const ser=a=>'[\n'+a.map(x=>' '+JSON.stringify(x).replace(/</g,'\\u003c')).join(',\n')+'\n];\n';
 const i1=h.indexOf('const news=')+11,i2=h.indexOf('/* AGENDA:');
 h=h.slice(0,i1)+ser(news)+h.slice(i2);
 const j1=h.indexOf('const agenda=')+13,j2=h.indexOf('\nconst esc=');
 h=h.slice(0,j1)+ser(agenda).replace(/\n$/,'')+h.slice(j2);
 fs.writeFileSync(path.join(root,'index.html'),h);
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const code=html.match(/<script>([\s\S]*)<\/script>/)[1];
const news=new Function(code.slice(code.indexOf('const news='),code.indexOf('/* AGENDA:'))+';return news;')();
const style=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso=pub=>{const m=String(pub).match(/(\d\d)\/(\d\d)\/(\d{4})(?:\s+(\d{1,2})h)?/);return m?`${m[3]}-${m[2]}-${m[1]}T${String(m[4]||0).padStart(2,'0')}:00:00-03:00`:''};
const pic=n=>`<div class="pic${n.img?'':' noimg'}"><img class="mas" src="/mascote.png" alt="">${n.img?`<img class="photo" src="${esc(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('noimg');this.remove()">`:''}${n.big?`<span class="big">${esc(n.big)}</span>`:''}</div>`;
const card=n=>`<a class="card" href="/materia/${esc(n.id)}/">${pic(n)}<div><span class="tag">${esc(n.tag)}</span> <span class="meta">${esc(n.pub)}</span></div><h3>${esc(n.t)}</h3><p>${esc(n.p)}</p><span class="more">ler matéria →</span></a>`;
const src=n=>`<div class="src">fonte: ${(n.s||[]).map(s=>`<a href="${esc(s[1])}" rel="nofollow noopener">${esc(s[0])}</a>`).join(' e ')}${n.d?', '+esc(n.d):''}</div>`;
const abs=u=>u.startsWith('/')?SITE+u:u;
const ids=new Set();
for(const n of news){
 if(!n.id||!/^[a-z0-9-]+$/.test(n.id)||ids.has(n.id))throw new Error('id inválido ou repetido: '+n.id);
 ids.add(n.id);
 const url=`${SITE}/materia/${n.id}/`;
 const rel=news.filter(x=>x!==n&&x.tag===n.tag).concat(news.filter(x=>x!==n&&x.tag!==n.tag)).slice(0,3);
 const ld={"@context":"https://schema.org","@type":"NewsArticle",headline:n.t,description:n.p,datePublished:iso(n.pub),image:n.img?[abs(n.img)]:[SITE+'/mascote.png'],mainEntityOfPage:url,articleSection:n.tag,publisher:{"@type":"Organization",name:"geeklhão",logo:{"@type":"ImageObject",url:SITE+'/mascote.png'}},author:{"@type":"Organization",name:"geeklhão",url:SITE}};
 const page=`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(n.t)} · geeklhão</title>
<meta name="description" content="${esc(n.p)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="geeklhão">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(n.t)}">
<meta property="og:description" content="${esc(n.p)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(n.img?abs(n.img):SITE+'/mascote.png')}">
<meta name="twitter:card" content="summary_large_image">
<meta property="article:published_time" content="${iso(n.pub)}">
<meta property="article:section" content="${esc(n.tag)}">
<link rel="icon" href="/mascote.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;900&family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>
<style>${style}
#materia{display:block}</style>
</head>
<body>
<header class="mast"><div class="wrap">
  <a class="brand" href="/" aria-label="geeklhão, início"><img src="/mascote.png" alt="mascote do geeklhão"><span class="word">geek<b>lhão</b></span></a>
  <div class="side"><strong>${esc(n.tag)}</strong>notícia curta da cena geek</div>
</div></header>
<main id="materia"><article class="wrap">
<a class="back" href="/">← todas as matérias</a>
<div><span class="tag">${esc(n.tag)}</span> <time class="meta" datetime="${iso(n.pub)}">${esc(n.pub)}</time></div>
<h1>${esc(n.t)}</h1>
<figure>${pic(n)}${n.cr?`<figcaption>imagem: ${esc(n.cr)}</figcaption>`:''}</figure>
<p class="lede">${esc(n.p)}</p>
<div class="body">${(n.c||[]).map(x=>`<p>${esc(x)}</p>`).join('')}</div>
${src(n)}
<section class="rel"><h2 class="sec">mais do geeklhão</h2><div class="grid">${rel.map(card).join('')}</div></section>
</article></main>
<footer><div class="wrap"><a class="word" href="/" style="text-decoration:none">geek<b>lhão</b></a><span>notícia curta da cena geek, três vezes por dia</span></div></footer>
</body>
</html>
`;
 fs.mkdirSync(path.join(root,'materia',n.id),{recursive:true});
 fs.writeFileSync(path.join(root,'materia',n.id,'index.html'),page);
}
// apaga páginas de matérias que saíram da lista
for(const d of fs.readdirSync(path.join(root,'materia'))){if(!ids.has(d))fs.rmSync(path.join(root,'materia',d),{recursive:true,force:true})}
const day=pub=>iso(pub).slice(0,10);
const urls=[`  <url><loc>${SITE}/</loc><lastmod>${day(news[0].pub)}</lastmod></url>`,...news.map(n=>`  <url><loc>${SITE}/materia/${n.id}/</loc><lastmod>${day(n.pub)}</lastmod></url>`)];
fs.writeFileSync(path.join(root,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(root,'robots.txt'),`User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`ok: ${news.length} matérias, sitemap e robots gerados`);
