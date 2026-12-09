/* Axily en Tienda Nube (Ipanema): interacciones de nuestras secciones (vanilla JS, sin dependencias).
   El precio sale de la ficha real del producto (data-variants de la sección nativa, que queda oculta)
   y el botón de compra usa el formulario nativo, así el carrito, el checkout y los píxeles son los de Tienda Nube. */

/* 1/12 (usuario: "ok hacelo"): PACK 4x2 del martes 1/12 al viernes 4/12 a las 23:59, hora de Argentina. Llegaron 200 cajas.
   Mientras dura: 1 caja al precio de la ficha · 2 cajas con 17% OFF cada una · 4 cajas al precio de 2. Envío gratis y 3 cuotas
   sin interés solo con las 4. Cuando termina, la página vuelve sola a precio de lista (lo que lleva data-liq-no).
   Para mirarla antes de que empiece: ?verliq=1. Para cortarla antes: cambiar FIN, commit, push y subir las plantillas.
   5/12 (usuario: "más allá de que no la estemos publicitando, el 4x2 tiene que quedar"): FIN pasa al 4/1/2027, un día antes
   del fin de la promo "Liquidación 4x2" de Tienda Nube (vigente hasta el 5/1/2027). Si se extiende allá, extender acá. */
window.AX_PROMO = (function () {
  var INI = Date.parse("2026-12-01T00:00:00-03:00"), FIN = Date.parse("2027-01-04T23:59:59-03:00");
  var forzar = /[?&]verliq=1(&|$)/.test(location.search);
  return { ini: INI, fin: FIN, activa: function () { var a = Date.now(); return a <= FIN && (forzar || a >= INI); } };
})();

(function () {
  "use strict";
  window.AX_OK = true;

  var CONF = window.AX_CONFIG || {};
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var plata = function (n) { return "$" + Math.round(n).toLocaleString("es-AR"); };

  /* ---------- datos del producto ----------
     La ficha nativa está en la página del producto y, en la portada, en la sección "producto destacado".
     Si es el producto de ejemplo del tema o no hay stock, el botón nativo viene deshabilitado. */
  var ficha = $("#single-product[data-variants]");
  var form = ficha && $("#product_form", ficha);
  var botonNativo = form && $(".js-addtocart", form);
  var nativoOk = !!(botonNativo && !botonNativo.disabled);
  var variante = null;
  if (nativoOk) {
    try {
      var variantes = JSON.parse(ficha.getAttribute("data-variants")) || [];
      variante = variantes.filter(function (v) { return v.available; })[0] || variantes[0] || null;
    } catch (e) { variante = null; }
  }
  function numero(v) { var n = typeof v === "number" ? v : parseFloat(String(v || "").replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".")); return isFinite(n) && n > 0 ? n : 0; }
  var PRECIO = CONF.precio || 24900;
  // 21/11: el precio de antes sale del CONFIG de las plantillas (la portada no tiene la ficha); en la ficha, si Tienda Nube
  // tiene "Precio promocional", manda ese
  var PRECIO_ANTES = numero(CONF.precioAntes);
  if (variante) {
    // 21/11: con "Precio promocional" en Tienda Nube, price_number es lo que se cobra y compare_at_price_number el precio de antes.
    // Si viniera al revés (el precio normal en price_number), manda el promocional, que es el que cobra el carrito.
    var cobra = numero(variante.price_number), antes = numero(variante.compare_at_price_number);
    var promo = variante.has_promotional_price ? numero(variante.promotional_price_number) : 0;
    if (promo && (!cobra || promo < cobra)) { antes = Math.max(antes, cobra); cobra = promo; }
    // el precio real manda, salvo que venga en otra unidad (ej. centavos)
    if (cobra && cobra > PRECIO / 3 && cobra < PRECIO * 3) PRECIO = cobra;
    if (antes >= PRECIO * 1.05 && antes <= PRECIO * 3) PRECIO_ANTES = antes;
  }
  if (!(PRECIO_ANTES >= PRECIO * 1.05 && PRECIO_ANTES <= PRECIO * 3)) PRECIO_ANTES = 0;
  var TRANSF = 0.9;

  /* ---------- stock real (1/12: "Quedan X de 200") ----------
     Sale de data-variants de nuestro producto (en la portada, del "producto destacado"). Sin control de stock en Tienda Nube
     viene null: ahí se muestra lo que lleva data-stock-no. Con 0 (o sin variantes disponibles), "agotado". */
  var STOCK = null, AGOTADO = false;
  if (ficha) {
    try {
      var todas = (JSON.parse(ficha.getAttribute("data-variants")) || []).filter(function (v) {
        return !CONF.productoId || v.product_id === CONF.productoId;
      });
      if (todas.length) {
        if (typeof todas[0].stock === "number") STOCK = Math.max(0, todas[0].stock);
        AGOTADO = STOCK === 0 || !todas.some(function (v) { return v.available; });
      }
    } catch (e) { STOCK = null; }
  }
  // con el stock completo (200 de 200) queda "Solo 200 cajas"; "Quedan X de 200" aparece con la primera venta
  var STOCK_TOTAL = CONF.stockTotal || 200;
  $$("[data-stock]").forEach(function (el) { el.textContent = STOCK === null ? "" : STOCK.toLocaleString("es-AR"); });
  $$("[data-stock-si]").forEach(function (el) { el.hidden = !(STOCK > 0 && STOCK < STOCK_TOTAL) || AGOTADO; });
  $$("[data-stock-no]").forEach(function (el) { el.hidden = !(STOCK === null || STOCK >= STOCK_TOTAL) || AGOTADO; });
  $$("[data-agotado]").forEach(function (el) { el.hidden = !AGOTADO; });
  // 9/12: el cartel dice "Liquidación" (sin la cantidad que queda) y "Se agotaron" en 0
  $$("[data-agotado-no]").forEach(function (el) { el.hidden = AGOTADO; });

  /* ---------- promociones (1/12: PACK 4x2; las fechas están en window.AX_PROMO, arriba) ----------
     Con la promo: 1 caja = el precio de la ficha · 2 cajas = 17% OFF en cada una (Tienda Nube: "17% OFF comprando 2 o más")
     · 4 cajas = 4x2 (Tienda Nube: "Llevá 4, pagá 2"). Sin la promo, cada caja a precio de lista.
     Envío gratis y 3 cuotas sin interés desde CONF.envioGratis (el mínimo que está en Tienda Nube): con la promo, solo el pack.
     −10% con transferencia (lo aplica Tienda Nube en el checkout). */
  var PACK = 4, DESC2 = typeof CONF.desc2 === "number" ? CONF.desc2 : 0.17, GRATIS_DESDE = CONF.envioGratis || 50000;
  function promoActiva() { return !!(window.AX_PROMO && window.AX_PROMO.activa()); }
  function total(n) {
    if (!promoActiva() || n < 2) return n * PRECIO;
    if (n === PACK) return 2 * PRECIO;
    return Math.round(n * PRECIO * (1 - DESC2));
  }
  function conBeneficios(n) { return total(n) >= GRATIS_DESDE; }
  function empujon() {
    return promoActiva() ? "Llevando 4: envío gratis y 3 cuotas sin interés" : "Desde " + plata(GRATIS_DESDE) + ": envío gratis y 3 cuotas sin interés";
  }
  function cuotasPara(n) { return conBeneficios(n) ? 3 : 0; }
  function textoCuotas(n, t, corto) {
    var c = cuotasPara(n);
    return c ? c + " cuotas" + (corto ? "" : " sin interés") + " de " + plata(t / c) : "";
  }
  // portada: la tabla de precios se arma con el mismo precio que la ficha (se repinta si la promo empieza o termina)
  function pintarTabla() {
    $$("[data-precio-cajas]").forEach(function (el) { el.textContent = plata(total(parseInt(el.getAttribute("data-precio-cajas"), 10))); });
    $$("[data-precio-caja-pack]").forEach(function (el) { el.textContent = plata(total(PACK) / PACK); });
  }
  pintarTabla();
  // 21/11 (usuario): el precio de antes tachado y el % en el sello de Black Friday. Solo en la caja suelta, y solo si en
  // Tienda Nube hay precio promocional: si se lo sacan, desaparece solo.
  $$("[data-precio-antes]").forEach(function (el) { el.textContent = PRECIO_ANTES ? plata(PRECIO_ANTES) : ""; el.hidden = !PRECIO_ANTES; });
  $$("[data-precio-off]").forEach(function (el) {
    el.textContent = PRECIO_ANTES ? "−" + Math.round((1 - PRECIO / PRECIO_ANTES) * 100) + "%" : "";
    el.hidden = !PRECIO_ANTES;
  });

  /* ---------- aparecer al scrollear ---------- */
  var revelar = $$("[data-revelar]");
  if ("IntersectionObserver" in window && revelar.length) {
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revelar.forEach(function (el) { io.observe(el); });
  } else {
    revelar.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- galería ---------- */
  var pista = $(".ax-galeria__pista");
  if (pista) {
    var items = $$(".ax-galeria__item", pista);
    var puntos = $$(".ax-galeria__puntos span");
    var thumbs = $$(".ax-galeria__thumbs button");
    var tira = $(".ax-galeria__thumbs");
    var prev = $(".ax-galeria__flecha--prev"), next = $(".ax-galeria__flecha--next");
    var cont = $(".ax-galeria__cont");
    var actual = 0;
    var marcar = function (i) {
      actual = i;
      puntos.forEach(function (p, k) { p.classList.toggle("is-on", k === i); });
      thumbs.forEach(function (t, k) { t.setAttribute("aria-current", k === i ? "true" : "false"); });
      if (cont) cont.textContent = (i + 1) + " / " + items.length;
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === items.length - 1;
      if (tira && thumbs[i] && tira.clientWidth) {
        tira.scrollTo({ left: thumbs[i].offsetLeft - (tira.clientWidth - thumbs[i].clientWidth) / 2, behavior: "smooth" });
      }
    };
    var ir = function (k) {
      k = Math.max(0, Math.min(items.length - 1, k));
      pista.scrollTo({ left: k * pista.clientWidth, behavior: "smooth" });
      marcar(k);
    };
    if (prev) prev.addEventListener("click", function () { ir(actual - 1); });
    if (next) next.addEventListener("click", function () { ir(actual + 1); });
    var raf = null;
    pista.addEventListener("scroll", function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = null;
        var i = Math.round(pista.scrollLeft / pista.clientWidth);
        if (i !== actual) marcar(Math.max(0, Math.min(items.length - 1, i)));
      });
    }, { passive: true });
    thumbs.forEach(function (t, k) { t.addEventListener("click", function () { ir(k); }); });
    marcar(0);
  }

  /* ---------- selector de cajas ---------- */
  var ofertas = $$('.ax-oferta input[name="oferta"]');
  function cajasElegidas() {
    var sel = ofertas.filter(function (o) { return o.checked; })[0];
    return sel ? parseInt(sel.value, 10) : 1;
  }
  function textoCta(n) { return AGOTADO ? "Se agotaron" : n === 1 ? "Quiero mi caja" : "Quiero mis " + n + " cajas"; }
  function pintarOferta() {
    var n = cajasElegidas(), t = total(n);
    pintarTabla();
    $$(".ax-js-precio").forEach(function (el) { el.textContent = plata(t); });
    $$(".ax-js-transf").forEach(function (el) { el.textContent = plata(t * TRANSF); });
    // 9/12 (usuario): el tachado de noviembre: esas cajas a precio de lista, solo si la promo las abarata
    $$(".ax-js-precio-lista").forEach(function (el) { var l = n * PRECIO; el.textContent = l > t ? plata(l) : ""; el.hidden = !(l > t); });
    // 1/12: con el pack, las cuotas; con 1 o 2 cajas, el empujón hacia las 4
    $$(".ax-js-cuotas").forEach(function (el) { el.textContent = cuotasPara(n) ? textoCuotas(n, t) : empujon(); el.closest("p").hidden = false; });
    $$(".ax-js-precio-etq").forEach(function (el) {
      el.textContent = n + (n === 1 ? " caja · " : " cajas · ") + n * 10 + " días · " + (conBeneficios(n) ? "envío gratis" : "+ envío");
    });
    $$(".ax-js-cta-texto").forEach(function (el) { el.textContent = textoCta(n); });
    // 28/10: en la barra fija van solo las cuotas (cuántas cajas ya lo dice el botón). Sin envío gratis, "+ envío"
    $$(".ax-js-sticky-detalle").forEach(function (el) { el.textContent = cuotasPara(n) ? textoCuotas(n, t, true) : "+ envío"; el.hidden = !el.textContent; });
    // cada tarjeta: su precio, sus cuotas (o "+ envío") y el precio por caja
    ofertas.forEach(function (o) {
      var k = parseInt(o.value, 10), tk = total(k), card = o.closest(".ax-oferta");
      var p = $(".ax-js-card-precio", card), d = $(".ax-js-card-dia", card), u = $(".ax-js-card-unidad", card);
      if (p) p.textContent = plata(tk);
      if (d) { d.textContent = cuotasPara(k) ? textoCuotas(k, tk, true) : "+ envío"; d.hidden = !d.textContent; }
      if (u) u.textContent = plata(tk / k) + " por caja";
      var ls = $(".ax-js-card-lista", card);
      if (ls) { var lk = k * PRECIO; ls.textContent = lk > tk ? plata(lk) : ""; ls.hidden = !(lk > tk); }
    });
    // "Llevá 4 por $X más": la diferencia entre el pack y las 2 cajas
    $$(".ax-js-sumar").forEach(function (el) { el.textContent = plata(total(PACK) - total(2)); });
    // 1/12: sin stock, los botones de compra no hacen nada
    $$("[data-agregar]").forEach(function (b) { b.disabled = AGOTADO; });
  }
  ofertas.forEach(function (o) { o.addEventListener("change", pintarOferta); });
  if (ofertas.length) pintarOferta();
  // "Sumá la 3ra": pasa la elección a 3 cajas. El botón está dentro de la tarjeta de 2, por eso corta el clic.
  $$("[data-sumar]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      var r = ofertas.filter(function (o) { return o.value === b.getAttribute("data-sumar"); })[0];
      if (!r) return;
      r.checked = true;
      pintarOferta();
      r.closest(".ax-oferta").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  /* ---------- comprar: usa el formulario nativo de Tienda Nube ---------- */
  function agregarAlCarrito(n) {
    if (!nativoOk) {
      // sin ficha que sirva acá: lleva a la página del producto
      if (CONF.urlProducto && location.pathname.indexOf("/productos/") !== 0) location.href = CONF.urlProducto + "#comprar";
      return;
    }
    var cant = $(".js-quantity-input", form);
    if (!cant) {
      cant = document.createElement("input");
      cant.type = "hidden"; cant.name = "quantity";
      form.appendChild(cant);
    }
    cant.value = String(n);
    cant.dispatchEvent(new Event("input", { bubbles: true }));
    cant.dispatchEvent(new Event("change", { bubbles: true }));
    botonNativo.click();
  }
  $$("[data-agregar]").forEach(function (b) {
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      agregarAlCarrito(ofertas.length ? cajasElegidas() : 1);
    });
  });

  /* ---------- videos cortos (28/10): mudos y en loop ----------
     El video se baja y arranca recién cuando aparece en pantalla (data-src -> src) y se pausa cuando sale.
     Con "reducir movimiento" no arranca solo: queda el póster con un botón de play. El botón también sirve para pausarlo. */
  var videos = $$("video[data-src]:not([data-sonido])");
  if (videos.length) {
    var quieto = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var marcarVideo = function (v) {
      var fig = v.closest(".ax-video"), btn = fig && $(".ax-video__btn", fig);
      if (fig) fig.classList.toggle("is-playing", !v.paused);
      if (btn) btn.setAttribute("aria-label", v.paused ? "Reproducir el video" : "Pausar el video");
    };
    var darPlay = function (v) {
      if (!v.getAttribute("src")) v.setAttribute("src", v.getAttribute("data-src"));
      v.muted = true;
      var pr = v.play();
      // si el navegador no lo deja arrancar solo (por ejemplo, con ahorro de batería), queda el botón de play
      if (pr && typeof pr.catch === "function") pr.catch(function () {
        var fig = v.closest(".ax-video");
        if (fig) fig.classList.add("ax-video--manual");
        marcarVideo(v);
      });
    };
    videos.forEach(function (v) {
      var fig = v.closest(".ax-video"), btn = fig && $(".ax-video__btn", fig);
      v.addEventListener("play", function () { marcarVideo(v); });
      v.addEventListener("pause", function () { marcarVideo(v); });
      if (fig && quieto) fig.classList.add("ax-video--manual");
      if (btn) {
        btn.hidden = false;
        btn.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          if (v.paused) { v.axPausado = false; darPlay(v); } else { v.axPausado = true; v.pause(); }
        });
      }
    });
    if ("IntersectionObserver" in window) {
      // 0,2: en el celu el paso 02 asoma un 23 % al lado del paso 01, y así ya se mueve
      var ioVideos = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
          var v = e.target;
          if (e.isIntersecting && e.intersectionRatio >= 0.2) {
            if (!quieto && !v.axPausado) darPlay(v);
          } else if (!v.paused) {
            v.pause();
          }
        });
      }, { threshold: [0, 0.2] });
      videos.forEach(function (v) { ioVideos.observe(v); });
    } else {
      videos.forEach(function (v) { var fig = v.closest(".ax-video"); if (fig) fig.classList.add("ax-video--manual"); });
    }
  }

  /* ---------- video con sonido (11/11, borrador): no se baja nada hasta que tocan play ----------
     Arranca con el póster y el botón grande; al tocar se baja, suena y se puede pausar (también tocando el video).
     Si sale de la pantalla, se pausa. Los cortos mudos de arriba no lo agarran (llevan data-src sin data-sonido). */
  $$("video[data-src][data-sonido]").forEach(function (v) {
    var fig = v.closest(".ax-video"), btn = fig && $(".ax-video__btn", fig);
    var marcar = function () {
      if (fig) fig.classList.toggle("is-playing", !v.paused && !v.ended);
      if (btn) btn.setAttribute("aria-label", (v.paused || v.ended) ? "Reproducir el video con sonido" : "Pausar el video");
    };
    var alternar = function (ev) {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      if (v.paused || v.ended) {
        if (!v.getAttribute("src")) v.setAttribute("src", v.getAttribute("data-src"));
        v.muted = false;
        var pr = v.play();
        if (pr && typeof pr.catch === "function") pr.catch(function () { marcar(); });
      } else {
        v.pause();
      }
    };
    v.addEventListener("play", marcar);
    v.addEventListener("pause", marcar);
    v.addEventListener("ended", marcar);
    v.addEventListener("click", alternar);
    if (btn) { btn.hidden = false; btn.addEventListener("click", alternar); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) { if (!e.isIntersecting && !v.paused) v.pause(); });
      }, { threshold: 0 }).observe(v);
    }
  });

  /* ---------- comparador antes / después ---------- */
  $$(".ax-comparador").forEach(function (c) {
    var r = $("input", c);
    var mover = function () { c.style.setProperty("--pos", r.value + "%"); };
    r.addEventListener("input", mover);
    mover();
  });

  /* ---------- barra fija de compra (celu): aparece cuando el botón principal quedó arriba ---------- */
  var sticky = $(".ax-sticky"), ctaPrincipal = $("#ax-cta-principal");
  if (sticky && ctaPrincipal) {
    var rafSticky = null;
    var chequearSticky = function () {
      rafSticky = null;
      sticky.classList.toggle("is-visible", ctaPrincipal.getBoundingClientRect().bottom < 0);
    };
    window.addEventListener("scroll", function () { if (!rafSticky) rafSticky = requestAnimationFrame(chequearSticky); }, { passive: true });
    window.addEventListener("resize", chequearSticky);
    chequearSticky();
  }

  /* ---------- aviso de cookies del tema (7/11, Fran: que no tape la primera pantalla) ----------
     Se ve recién cuando la persona baja, y se esconde mientras el botón principal de compra está en pantalla */
  var raiz = document.documentElement, rafCookies = null;
  var chequearCookies = function () {
    rafCookies = null;
    var r = ctaPrincipal && ctaPrincipal.getBoundingClientRect();
    var tapaCompra = !!r && r.top < window.innerHeight && r.bottom > 0;
    raiz.classList.toggle("ax-cookies-espera", window.scrollY < window.innerHeight * 0.5 || tapaCompra);
  };
  window.addEventListener("scroll", function () { if (!rafCookies) rafCookies = requestAnimationFrame(chequearCookies); }, { passive: true });
  window.addEventListener("resize", chequearCookies);
  chequearCookies();
})();

/* ---------- cartel de la promo con reloj (15/11; 1/12: PACK 4x2 con fin fijo, el viernes 4/12 a las 23:59) ----------
   Lo que lleva data-liq / data-liq-si se ve mientras dura la promo (window.AX_PROMO, arriba de todo) y data-liq-no cuando
   termina (hora de Argentina): después la página vuelve sola a precio de lista. Para mirarla antes: ?verliq=1.
   El botón compra lo que dice la opción elegida (1, 2 o 4 cajas); con 4, Tienda Nube da el 4x2, envío gratis y 3 cuotas. */
(function () {
  "use strict";
  var P = window.AX_PROMO;
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  if (!P || !$$("[data-liq], [data-liq-si], [data-liq-no]").length) return;
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  function diaYFecha(t) { var d = new Date(t - 3 * 3600 * 1000); return DIAS[d.getUTCDay()] + " " + d.getUTCDate() + "/" + (d.getUTCMonth() + 1); }
  var dos = function (n) { return (n < 10 ? "0" : "") + n; };
  function radio(v) { return $$('.ax-oferta input[name="oferta"]').filter(function (o) { return v ? o.value === v : o.checked; })[0]; }
  var estado = null;
  function precios() {
    if (!estado) return;
    // la barra fija dice cuántas cajas lleva la opción elegida (el botón compra eso, igual que el de arriba);
    // el cartel rojo al lado del precio ("4 al precio de 2") va solo con el pack
    var sel = radio(), n = sel ? parseInt(sel.value, 10) || 1 : 1;
    $$(".ax-js-liq-cajas").forEach(function (el) { el.textContent = n === 1 ? "1 caja" : n + " cajas"; });
    $$(".ax-js-liq-cta").forEach(function (el) { el.textContent = n === 1 ? "Quiero mi caja" : "Quiero mis " + n; });
    $$("[data-liq-ahorro]").forEach(function (el) { el.hidden = n !== 4; });
  }
  function aplicar() {
    var on = P.activa();
    if (on !== estado) {
      estado = on;
      document.documentElement.classList.toggle("ax-liq-on", on);
      $$("[data-liq], [data-liq-si]").forEach(function (el) { el.hidden = !on; });
      $$("[data-liq-no]").forEach(function (el) { el.hidden = on; });
      var sel = radio();                       // que el selector se vuelva a pintar con o sin la promo
      if (sel) sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    precios();
  }
  // 1/12 (usuario: "el reloj dejalo solo por 24hs corriendo"): cuenta lo que queda del día (hora de Argentina) con
  // "Hoy quedan" y se reinicia a las 00:00. El último día, el fin del día es el fin de la promo: ahí dice "Termina en".
  function finDelDia(t) { var dia = 24 * 3600 * 1000, ar = 3 * 3600 * 1000; return Math.floor((t - ar) / dia) * dia + dia - 1000 + ar; }
  function reloj() {
    var fin = Math.min(finDelDia(Date.now()), P.fin), ultimo = fin >= P.fin;
    var s = Math.floor(Math.max(0, fin - Date.now()) / 1000);
    $$("[data-liq-etq]").forEach(function (el) { el.textContent = ultimo ? "Termina en" : "Hoy quedan"; });
    $$("[data-liq-etq-min]").forEach(function (el) { el.textContent = ultimo ? "termina en" : "hoy quedan"; });
    $$("[data-liq-hasta]").forEach(function (el) { el.textContent = diaYFecha(P.fin); });
    var h = dos(Math.floor(s / 3600)), mi = dos(Math.floor(s / 60) % 60), se = dos(s % 60);
    $$("[data-liq-reloj]").forEach(function (el) { el.textContent = h + ":" + mi + ":" + se; });
    $$("[data-liq-h]").forEach(function (el) { el.textContent = h; });
    $$("[data-liq-m]").forEach(function (el) { el.textContent = mi; });
    $$("[data-liq-s]").forEach(function (el) { el.textContent = se; });
  }
  document.addEventListener("change", function (e) { if (e.target && e.target.name === "oferta") setTimeout(precios, 0); });
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-sumar]")) setTimeout(precios, 0); });
  aplicar();
  reloj();
  setInterval(function () { aplicar(); if (estado) reloj(); }, 1000);
})();
