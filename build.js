// Gera uma página de verdade pra cada matéria (materia/<id>/index.html), o sitemap.xml e o robots.txt.
// Rodar depois de editar o index.html: node build.js
const fs=require('fs'),path=require('path');
const SITE='https://geeklhao.com.br';
const root=__dirname;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const code=html.match(/<script>([\s\S]*)<\/script>/)[1];
const news=new Function(code.slice(code.indexOf('const news='),code.indexOf('/* AGENDA:'))+';return news;')();
const style=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso=pub=>{const m=String(pub).match(/(\d\d)\/(\d\d)\/(\d{4})(?:\s+(\d{1,2})h)?/);return m?`${m[3]}-${m[2]}-${m[1]}T${String(m[4]||0).padStart(2,'0')}:00:00-03:00`:''};
const pic=n=>`<div class="pic${n.img?'':' noimg'}"><img class="mas" src="/mascote.png" alt="">${n.img?`<img class="photo" src="${esc(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('noimg');this.remove()">`:''}${n.big?`<span class="big">${esc(n.big)}</span>`:''}</div>`;
const body=n=>(n.c||[]).map((x,i)=>`<p>${esc(x)}</p>`+(n.g||[]).filter(g=>g[0]===i).map(g=>`<figure class="gal"><img src="${esc(g[1])}" alt="${esc(g[2])}" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"><figcaption>${esc(g[2])}</figcaption></figure>`).join('')).join('');
const card=n=>`<a class="card" href="/materia/${esc(n.id)}/">${pic(n)}<div><span class="tag">${esc(n.tag)}</span> <span class="meta">${esc(n.pub)}</span></div><h3>${esc(n.t)}</h3><p>${esc(n.p)}</p><span class="more">ler matéria →</span></a>`;
const src=n=>`<div class="src">fonte: ${(n.s||[]).map(s=>`<a href="${esc(s[1])}" rel="nofollow noopener">${esc(s[0])}</a>`).join(' e ')}${n.d?', '+esc(n.d):''}</div>`;
const ids=new Set();
for(const n of news){
 if(!n.id||!/^[a-z0-9-]+$/.test(n.id)||ids.has(n.id))throw new Error('id inválido ou repetido: '+n.id);
 ids.add(n.id);
 const url=`${SITE}/materia/${n.id}/`;
 const rel=news.filter(x=>x!==n&&x.tag===n.tag).concat(news.filter(x=>x!==n&&x.tag!==n.tag)).slice(0,3);
 const ld={"@context":"https://schema.org","@type":"NewsArticle",headline:n.t,description:n.p,datePublished:iso(n.pub),image:n.img?[n.img]:[SITE+'/mascote.png'],mainEntityOfPage:url,articleSection:n.tag,publisher:{"@type":"Organization",name:"geeklhão",logo:{"@type":"ImageObject",url:SITE+'/mascote.png'}},author:{"@type":"Organization",name:"geeklhão",url:SITE}};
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
<meta property="og:image" content="${esc(n.img||SITE+'/mascote.png')}">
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
<div class="body">${body(n)}</div>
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
fs.writeFileSync(path.join(root,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`ok: ${news.length} matérias, sitemap e robots gerados`);
