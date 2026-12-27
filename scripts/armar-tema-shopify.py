# Arma el tema de Shopify de hattori a partir de la tienda en public/
import os, re, json, shutil
R=__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__))); P=R+'/public'; T=R+'/shopify-tema'
shutil.rmtree(T, ignore_errors=True)
for d in ['layout','templates','sections','snippets','assets','config','locales']: os.makedirs(f'{T}/{d}')
def w(p,s): open(f'{T}/{p}','w').write(s.strip()+'\n')
idx=open(P+'/index.html').read(); app=open(P+'/app.js').read()

# ---------- assets
for f in ['hattori-negro.png','favicon.png','fondo-portada.jpg','fondo-papel.jpg','fondo-yeso.jpg','fondo-kraft.jpg','fondo-flor.jpg','lino.jpg','tela-beige.webp','rosario.png','sello-h.png']:
    shutil.copy(f'{P}/marca/{f}', f'{T}/assets/{f}')
shutil.copy(P+'/tinta.js', T+'/assets/tinta.js')
for f in sorted(os.listdir(P+'/productos')):
    shutil.copy(f'{P}/productos/{f}', f'{T}/assets/pieza-{f}')
css=open(P+'/styles.css').read()
css=re.sub(r'url\(/marca/([^)]+)\)', r'url(\1)', css)
css+='''
/* ---- Ajustes para Shopify ---- */
.ficha.en-pagina { position:relative; inset:auto; z-index:auto; overflow:visible; }
.ficha.en-pagina .cerrar { text-decoration:none; }
.hero-dog, .pie-wm, .ficha-foto img, .miniaturas img { height:auto; }
.ficha-foto img { height:100%; }
.filtros a { text-decoration:none; }
.filtros a.on { text-decoration:underline; }
.card .ph img.foto { object-fit:cover; padding:0; mix-blend-mode:normal; }
.card .ph a { position:absolute; inset:0; }
.card form { margin:0; }
.como.en-pagina { display:block; position:static; }
.carro-pagina { min-height:60vh; max-width:820px; margin:0 auto; padding:56px 16px 80px; font-family:"Courier Prime", var(--mono); }
.carro-pagina h1 { font:400 15px/1.3 "Courier Prime", var(--mono); text-transform:uppercase; letter-spacing:.14em; margin:0 0 30px; }
.carro-linea { display:grid; grid-template-columns:90px 1fr auto auto; gap:18px; align-items:center; padding:16px 0; border-top:1px solid rgba(27,26,23,.2); }
.carro-linea img { width:90px; aspect-ratio:4/5; object-fit:cover; display:block; }
.carro-linea input { width:52px; font:inherit; padding:6px; background:transparent; border:1px solid #1b1a17; }
.carro-linea a { color:inherit; font-size:12px; }
.carro-total { display:flex; justify-content:space-between; padding:22px 0; border-top:1px solid rgba(27,26,23,.2); font-size:15px; }
.carro-botones { display:flex; gap:14px; justify-content:flex-end; flex-wrap:wrap; }
.pagina-texto { max-width:720px; margin:0 auto; padding:60px 16px 90px; font-family:"Courier Prime", var(--mono); line-height:1.7; }
'''
w('assets/hattori.css', css)
m=re.search(r'// Zoom de fotos.*?\n(?=\$\(\'ficha\'\)\.addEventListener)', app, re.S)
zoomjs=m.group(0)
fondos=app[app.index('// Portada: cambia el fondo'):]
desde_hash='''
// Cómo comprar: se abre como página aparte cuando la dirección termina en #como-comprar
function desdeHash() {
  const como = document.getElementById('como-comprar'); if (!como) return;
  const abrir = location.hash === '#como-comprar';
  como.classList.toggle('abierta', abrir); como.setAttribute('aria-hidden', String(!abrir));
  document.body.classList.toggle('sin-scroll', abrir);
  if (abrir) como.scrollTop = 0;
}
addEventListener('hashchange', desdeHash); desdeHash();
addEventListener('keydown', (e) => { if (e.key === 'Escape' && location.hash === '#como-comprar') location.hash = 'piezas'; });
'''
w('assets/tienda.js', f'''
const $ = (id) => document.getElementById(id);
{zoomjs}
if ($('ficha')) $('ficha').addEventListener('click', (e) => {{ const im = e.target.closest('.cuadro img'); if (im) abrirZoom(im); }});
document.addEventListener('keydown', (e) => {{
  if (zoom) {{ if (e.key === 'Escape') cerrarZoom(); if (e.key === 'ArrowRight') pasarZoom(1); if (e.key === 'ArrowLeft') pasarZoom(-1); }}
}});
{desde_hash}
{fondos}
''')

# ---------- layout
svg=re.search(r'<svg width="0" height="0".*?</svg>', idx, re.S).group(0)
fonts=re.search(r'<link href="https://fonts.googleapis.com[^>]+>', idx).group(0)
rosario='<div class="rosario" aria-hidden="true"><img src="{{ \'rosario.png\' | asset_url }}" alt="" width="691" height="1597"></div>'
w('layout/theme.liquid', f'''
<!DOCTYPE html>
<html lang="{{{{ request.locale.iso_code }}}}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{{{ page_title }}}}{{% unless page_title contains shop.name %}} · {{{{ shop.name }}}}{{% endunless %}}</title>
  {{% if page_description %}}<meta name="description" content="{{{{ page_description | escape }}}}">{{% endif %}}
  <link rel="icon" href="{{{{ 'favicon.png' | asset_url }}}}">
  <link rel="canonical" href="{{{{ canonical_url }}}}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  {fonts}
  {{{{ 'hattori.css' | asset_url | stylesheet_tag }}}}
  {{{{ content_for_header }}}}
</head>
<body class="tienda">
  {{% sections 'header-group' %}}
  {{{{ content_for_layout }}}}
  {{% sections 'footer-group' %}}
  {rosario}
  {svg}
  <script src="{{{{ 'tienda.js' | asset_url }}}}" defer></script>
</body>
</html>
''')

# ---------- sections
w('sections/header.liquid', '''
<header class="nav">
  <nav class="nav-l">
    <a href="{{ routes.all_products_collection_url }}">Piezas</a>
    <a href="{{ routes.all_products_collection_url }}/ropa">Ropa</a>
    <a href="{{ routes.all_products_collection_url }}/accesorios">Accesorios</a>
    <a href="{{ routes.root_url }}#como-comprar">Cómo comprar</a>
  </nav>
  <a class="nav-logo" href="{{ routes.root_url }}" aria-label="hattori, inicio"><img src="{{ 'hattori-negro.png' | asset_url }}" alt="hattori" width="1200" height="415"></a>
  <div class="nav-r">
    {% if section.settings.whatsapp != blank %}<a href="https://wa.me/{{ section.settings.whatsapp | remove: '+' | remove: ' ' }}" target="_blank" rel="noopener">WhatsApp</a>{% endif %}
    <a href="{{ routes.cart_url }}">Carro ({{ cart.item_count }})</a>
  </div>
</header>
{% schema %}
{"name":"Encabezado","settings":[{"type":"text","id":"whatsapp","label":"Número de WhatsApp (con código de país, ej. 56912345678)"}]}
{% endschema %}
''')
w('sections/footer.liquid', '''
<footer class="pie">
  <p class="pie-pregunta">¿Qué has estado esperando<br>con tantas ansias<br>toda tu vida?</p>
  <img class="pie-wm" src="{{ 'hattori-negro.png' | asset_url }}" alt="hattori" width="1200" height="415" loading="lazy">
  <div class="pie-row">
    <span>Piezas elegidas a mano</span>
    <span>Sin reposición</span>
    <span>© {{ 'now' | date: '%Y' }} hattori</span>
  </div>
</footer>
{% schema %}
{"name":"Pie de página"}
{% endschema %}
''')
w('sections/header-group.json', json.dumps({"type":"header","name":"Encabezado","sections":{"header":{"type":"header","settings":{}}},"order":["header"]}))
w('sections/footer-group.json', json.dumps({"type":"footer","name":"Pie","sections":{"footer":{"type":"footer","settings":{}}},"order":["footer"]}))
w('sections/hero.liquid', '''
<section class="hero" aria-label="hattori">
  <div class="hero-panel hero-a">
    <div class="hero-fondos" aria-hidden="true"><i class="f1 on"></i><i class="f2"></i><i class="f3"></i><i class="f5"></i><i class="f6"></i></div>
    <img class="hero-dog" src="{{ 'hattori-negro.png' | asset_url }}" alt="hattori" width="1200" height="415">
  </div>
  <h1 class="sr-only">{{ shop.name }}</h1>
</section>
<script src="{{ 'tinta.js' | asset_url }}" defer></script>
{% schema %}
{"name":"Portada","presets":[{"name":"Portada"}]}
{% endschema %}
''')
w('sections/cinta.liquid', '''
<section class="cinta" aria-hidden="true">
  <div class="cinta-track">
    {%- for i in (1..12) -%}<span>{{ section.settings.texto }}</span><i class="sep"></i>{%- endfor -%}
  </div>
</section>
{% schema %}
{"name":"Huincha","settings":[{"type":"text","id":"texto","label":"Texto","default":"Lo que buscas también te busca"}],"presets":[{"name":"Huincha"}]}
{% endschema %}
''')
w('snippets/tarjeta.liquid', '''
{%- liquid
  assign v = product.selected_or_first_available_variant
  assign quedan = v.inventory_quantity
  assign con_stock = true
  if v.inventory_management == 'shopify'
    assign con_stock = false
  endif
-%}
<article class="card {% unless product.available %}soldout{% endunless %}">
  <div class="meta"><h2>{{ product.title | escape }}<small>{{ product.type | default: 'Ropa' | escape }}</small></h2><span class="price">{{ product.price | money_without_trailing_zeros }}</span></div>
  <div class="ph">
    <a href="{{ product.url }}" aria-label="Ver {{ product.title | escape }}"></a>
    {%- if product.featured_media -%}{{ product.featured_media | image_url: width: 900 | image_tag: class: 'foto', loading: 'lazy', alt: product.title }}{%- endif -%}
    {%- if product.media[1] -%}{{ product.media[1] | image_url: width: 900 | image_tag: class: 'foto alt', loading: 'lazy', alt: '' }}{%- endif -%}
    {%- if product.available and con_stock == false and quedan == 1 -%}<span class="badge">Última</span>{%- endif -%}
  </div>
  <div class="info">
    {%- if product.available == false -%}<span class="stock out">Agotado</span>
    {%- elsif con_stock -%}<span class="stock">Disponible</span>
    {%- elsif quedan == 1 -%}<span class="stock low">Última unidad</span>
    {%- else -%}<span class="stock {% if quedan <= 2 %}low{% endif %}">Quedan {{ quedan }}</span>{%- endif -%}
    {%- if product.available -%}
      {%- form 'product', product -%}<input type="hidden" name="id" value="{{ v.id }}"><button class="link" type="submit">Agregar +</button>{%- endform -%}
    {%- else -%}<span class="link" aria-disabled="true">Se fue</span>{%- endif -%}
  </div>
</article>
''')
w('snippets/filtros.liquid', '''
<nav class="filtros" aria-label="Categorías">
  <a class="link {% if actual == 'all' %}on{% endif %}" href="{{ routes.all_products_collection_url }}">Todo</a>
  <a class="link {% if actual == 'ropa' %}on{% endif %}" href="{{ routes.all_products_collection_url }}/ropa">Ropa</a>
  <a class="link {% if actual == 'accesorios' %}on{% endif %}" href="{{ routes.all_products_collection_url }}/accesorios">Accesorios</a>
</nav>
''')
w('sections/piezas.liquid', '''
{%- assign col = section.settings.coleccion | default: collections.all -%}
<main id="piezas">
  <div class="section-head">{% render 'filtros', actual: 'all' %}<span class="label muted">{% if col.products_count > 0 %}{{ col.products_count }} piezas{% endif %}</span></div>
  <div class="grid">
    {%- for product in col.products limit: section.settings.cantidad -%}{% render 'tarjeta', product: product %}{%- else -%}{% render 'vitrina-muestra' %}{%- endfor -%}
  </div>
</main>
{% schema %}
{"name":"Piezas","settings":[{"type":"collection","id":"coleccion","label":"Colección (vacío = todas las piezas)"},{"type":"range","id":"cantidad","label":"Cuántas mostrar","min":3,"max":48,"step":3,"default":24}],"presets":[{"name":"Piezas"}]}
{% endschema %}
''')
w('snippets/vitrina-muestra.liquid', '''
{%- comment -%} Se ve solo mientras la tienda no tiene productos: muestra las 3 piezas para que el diseño se vea completo. {%- endcomment -%}
{%- assign piezas = 'pintado|negro|deshilachado' | split: '|' -%}
{%- assign nombres = 'Pantalón pintado|Jeans negro bordado|Jeans deshilachados' | split: '|' -%}
{%- for p in piezas -%}
<article class="card">
  <div class="meta"><h2>{{ nombres[forloop.index0] }}<small>Ropa</small></h2><span class="price">$39.990</span></div>
  <div class="ph">
    <img class="foto" src="{{ 'pieza-' | append: p | append: '-frente.jpg' | asset_url }}" alt="{{ nombres[forloop.index0] }}" width="1200" height="1500" loading="lazy">
    <img class="foto alt" src="{{ 'pieza-' | append: p | append: '-espalda.jpg' | asset_url }}" alt="" width="1200" height="1500" loading="lazy">
  </div>
  <div class="info"><span class="stock">Quedan 3</span><span class="link">Muy pronto</span></div>
</article>
{%- endfor -%}
''')
w('sections/main-collection.liquid', '''
<main id="piezas">
  <div class="section-head">{%- assign actual = current_tags.first | default: collection.handle -%}{% render 'filtros', actual: actual %}<span class="label muted">{{ collection.products_count }} piezas</span></div>
  {%- paginate collection.products by 24 -%}
  <div class="grid">
    {%- for product in collection.products -%}{% render 'tarjeta', product: product %}{%- else -%}<p class="empty label">Pronto subiremos {{ collection.title | downcase | escape }}.</p>{%- endfor -%}
  </div>
  {%- if paginate.pages > 1 -%}<div class="section-head">{{ paginate | default_pagination }}</div>{%- endif -%}
  {%- endpaginate -%}
</main>
{% schema %}
{"name":"Colección"}
{% endschema %}
''')
w('sections/main-product.liquid', '''
{%- liquid
  assign v = product.selected_or_first_available_variant
  assign quedan = v.inventory_quantity
  assign n = product.id | modulo: 100
-%}
<section class="ficha en-pagina" id="ficha" aria-label="Pieza">
  <div class="ficha-foto"><figure class="cuadro">{{ product.featured_media | image_url: width: 1800 | image_tag: alt: product.title }}</figure></div>
  <div class="ficha-hoja">
    <a class="link cerrar" href="{{ routes.all_products_collection_url }}">Cerrar</a>
    {%- if product.media.size > 1 -%}
    <div class="miniaturas">
      {%- for m in product.media offset: 1 -%}<figure class="cuadro">{{ m | image_url: width: 1400 | image_tag: loading: 'lazy', alt: product.title }}</figure>{%- endfor -%}
    </div>
    {%- endif -%}
    <div class="datos">
      <div class="fila"><h2>‘{{ product.title | escape }}’<small>{{ product.type | default: 'Ropa' | escape }}</small></h2><span>{% if v.inventory_management == 'shopify' %}Quedan {% if quedan > 0 %}{{ quedan }}{% else %}0{% endif %}{% endif %}</span></div>
      <div class="fila"><span>Precio {{ v.price | money_without_trailing_zeros }}</span><span>Nº {{ n | prepend: '0' | slice: -2, 2 }}</span></div>
      {%- if product.description != blank -%}<div class="desc">{{ product.description }}</div>{%- endif -%}
      {%- form 'product', product -%}
        {%- if product.has_only_default_variant -%}
          <input type="hidden" name="id" value="{{ v.id }}">
        {%- else -%}
          <select name="id" class="btn-hoja" style="margin-bottom:14px">{%- for x in product.variants -%}<option value="{{ x.id }}" {% if x == v %}selected{% endif %} {% unless x.available %}disabled{% endunless %}>{{ x.title | escape }}</option>{%- endfor -%}</select>
        {%- endif -%}
        <button class="btn-hoja" type="submit" {% unless product.available %}disabled{% endunless %}>{% if product.available %}Agregar al carro{% else %}Agotado{% endif %}</button>
      {%- endform -%}
    </div>
    <footer class="hoja-pie">
      <img src="{{ 'sello-h.png' | asset_url }}" alt="hattori" width="256" height="256">
      <div><span>hattori ‘piezas’</span><span>Elegidas a mano · sin reposición</span></div>
      <span class="num">{{ n }}</span>
    </footer>
  </div>
</section>
{% schema %}
{"name":"Ficha de la pieza"}
{% endschema %}
''')
como=re.search(r'<section class="como".*?</section>', idx, re.S).group(0)
como=re.sub(r'\s*<a class="como-cerrar".*?</a>','',como).replace('class="como"','class="como en-pagina"').replace(' aria-hidden="true"','')
como_inicio=re.search(r'<section class="como".*?</section>', idx, re.S).group(0)
w('sections/como-comprar-inicio.liquid', como_inicio+'''
{% schema %}
{"name":"Cómo comprar (se abre desde el menú)","presets":[{"name":"Cómo comprar (menú)"}]}
{% endschema %}
''')
w('sections/como-comprar.liquid', como+'''
{% schema %}
{"name":"Cómo comprar","presets":[{"name":"Cómo comprar"}]}
{% endschema %}
''')
w('sections/main-page.liquid', '''
<div class="pagina-texto"><h1 class="label">{{ page.title | escape }}</h1>{{ page.content }}</div>
{% schema %}
{"name":"Página"}
{% endschema %}
''')
w('sections/main-cart.liquid', '''
<div class="carro-pagina">
  <h1>Tu carro</h1>
  {%- if cart.item_count > 0 -%}
  <form action="{{ routes.cart_url }}" method="post">
    {%- for item in cart.items -%}
    <div class="carro-linea">
      {%- if item.image -%}{{ item.image | image_url: width: 240 | image_tag: alt: item.product.title }}{%- else -%}<span></span>{%- endif -%}
      <div><a href="{{ item.url }}">{{ item.product.title | escape }}</a>{% unless item.product.has_only_default_variant %}<br><small>{{ item.variant.title | escape }}</small>{% endunless %}<br><small>{{ item.final_price | money_without_trailing_zeros }} c/u</small><br><a href="{{ item.url_to_remove }}">Quitar</a></div>
      <input type="number" name="updates[]" value="{{ item.quantity }}" min="0" {% if item.variant.inventory_management == 'shopify' %}max="{{ item.variant.inventory_quantity }}"{% endif %} aria-label="Cantidad">
      <span>{{ item.final_line_price | money_without_trailing_zeros }}</span>
    </div>
    {%- endfor -%}
    <div class="carro-total"><span>Total</span><span>{{ cart.total_price | money_without_trailing_zeros }}</span></div>
    <div class="carro-botones"><button class="btn-hoja" type="submit" name="update">Actualizar</button><button class="btn-hoja" type="submit" name="checkout">Pagar</button></div>
  </form>
  {%- else -%}
  <p>Tu carro está vacío. <a href="{{ routes.all_products_collection_url }}">Ver las piezas</a></p>
  {%- endif -%}
</div>
{% schema %}
{"name":"Carro"}
{% endschema %}
''')
w('sections/main-404.liquid', '''
<div class="pagina-texto"><h1 class="label">No encontramos esta página</h1><p><a href="{{ routes.all_products_collection_url }}">Ver las piezas</a></p></div>
{% schema %}
{"name":"404"}
{% endschema %}
''')
w('sections/main-search.liquid', '''
<main id="piezas">
  <div class="section-head"><form action="{{ routes.search_url }}"><input class="btn-hoja" type="search" name="q" value="{{ search.terms | escape }}" placeholder="Buscar"></form><span class="label muted">{{ search.results_count }} resultados</span></div>
  <div class="grid">{%- for item in search.results -%}{%- if item.object_type == 'product' -%}{% render 'tarjeta', product: item %}{%- endif -%}{%- endfor -%}</div>
</main>
{% schema %}
{"name":"Búsqueda"}
{% endschema %}
''')
w('sections/main-list-collections.liquid', '''
<div class="pagina-texto">{%- for c in collections -%}<p><a href="{{ c.url }}">{{ c.title | escape }}</a></p>{%- endfor -%}</div>
{% schema %}
{"name":"Colecciones"}
{% endschema %}
''')
w('sections/main-password.liquid', '''
<div class="pagina-texto" style="text-align:center"><img src="{{ 'hattori-negro.png' | asset_url }}" alt="hattori" width="320" height="111"><p>Muy pronto.</p>{%- form 'storefront_password' -%}<input class="btn-hoja" type="password" name="password" placeholder="Contraseña"> <button class="btn-hoja" type="submit">Entrar</button>{%- endform -%}</div>
{% schema %}
{"name":"Contraseña"}
{% endschema %}
''')

# ---------- templates
def tpl(name, secs):
    w(f'templates/{name}.json', json.dumps({"sections":{k:{"type":t,"settings":{}} for k,t in secs},"order":[k for k,_ in secs]}, ensure_ascii=False, indent=2))
tpl('index',[('portada','hero'),('huincha','cinta'),('piezas','piezas'),('como','como-comprar-inicio')])
tpl('product',[('main','main-product')])
tpl('collection',[('main','main-collection')])
tpl('cart',[('main','main-cart')])
tpl('page',[('main','main-page')])
tpl('page.como-comprar',[('main','como-comprar')])
tpl('404',[('main','main-404')])
tpl('search',[('main','main-search')])
tpl('list-collections',[('main','main-list-collections')])
w('templates/password.json', json.dumps({"layout":"password","sections":{"main":{"type":"main-password","settings":{}}},"order":["main"]}))
w('layout/password.liquid', '''
<!DOCTYPE html>
<html lang="{{ request.locale.iso_code }}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{{ shop.name }}</title>{{ 'hattori.css' | asset_url | stylesheet_tag }}{{ content_for_header }}</head>
<body class="tienda">{{ content_for_layout }}</body></html>
''')

# ---------- config y textos
w('config/settings_schema.json', json.dumps([{"name":"theme_info","theme_name":"hattori","theme_version":"1.0.0","theme_author":"hattori","theme_documentation_url":"https://help.shopify.com/manual/online-store/themes","theme_support_url":"https://help.shopify.com/"}], indent=2))
w('config/settings_data.json', json.dumps({"current":"Default","presets":{"Default":{}}}, indent=2))
w('locales/es.default.json', json.dumps({"general":{"tienda":"hattori"}}, ensure_ascii=False, indent=2))
w('locales/en.json', json.dumps({"general":{"tienda":"hattori"}}, indent=2))
print('tema listo')
