/* =====================================================================
   JAVASCRIPT
   ===================================================================== */
(function(){
  'use strict';

  // --- Config WhatsApp ---
  // Formato internacional AR: 54 9 11 3019 3941
  var WA_NUMBER = '5491130193941';
  function waLink(msg){
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg || 'Hola, quiero hacer una consulta a Ferretería Los 2 Pibes.');
  }
  // Todos los elementos .wa abren WhatsApp con su mensaje prearmado (data-msg)
  document.querySelectorAll('.wa').forEach(function(el){
    el.setAttribute('href', waLink(el.getAttribute('data-msg')));
    el.setAttribute('target', '_blank');
    el.setAttribute('rel', 'noopener');
  });

  // --- Header con sombra al scrollear ---
  var header = document.getElementById('header');
  function onScroll(){
    if(window.scrollY > 30) header.classList.add('scrolled');
    else header.classList.remove('scrolled');
  }
  window.addEventListener('scroll', onScroll, {passive:true});
  onScroll();

  // --- Menú mobile ---
  var burger = document.getElementById('burger');
  var mobileNav = document.getElementById('mobileNav');
  function toggleMenu(force){
    var open = force !== undefined ? force : !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
  }
  burger.addEventListener('click', function(){ toggleMenu(); });
  mobileNav.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){ toggleMenu(false); });
  });

  // --- Reveal on scroll ---
  var reveals = document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, {threshold:0.12, rootMargin:'0px 0px -8% 0px'});
    reveals.forEach(function(r){ io.observe(r); });
  } else {
    reveals.forEach(function(r){ r.classList.add('in'); });
  }

  // --- Parallax sutil del hero ---
  var heroBg = document.getElementById('heroBg');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(heroBg && !reduce){
    window.addEventListener('scroll', function(){
      var y = window.scrollY;
      if(y < window.innerHeight){
        heroBg.style.transform = 'scale(1.08) translateY(' + (y * 0.18) + 'px)';
      }
    }, {passive:true});
  }

  // --- Parallax de los slabs: ligado directo al scroll (sin inercia/drift) ---
  var slabs = [].map.call(document.querySelectorAll('.slab'), function(el){
    return { el:el, bg:el.querySelector('.slab__bg') };
  });
  if(slabs.length && !reduce){
    var STRENGTH = 0.12;   // sutil: ~±48px de desplazamiento
    var SCALE = 1.08;
    var ticking = false;
    function applyParallax(){
      ticking = false;
      var vh = window.innerHeight;
      for(var i=0; i<slabs.length; i++){
        var o = slabs[i];
        if(!o.bg) continue;
        var rect = o.el.getBoundingClientRect();
        if(rect.bottom > -80 && rect.top < vh + 80){
          // progress 0 (entra por abajo) -> 1 (sale por arriba): monótono con el scroll
          var progress = (vh - rect.top) / (vh + rect.height);
          var offset = (progress - 0.5) * rect.height * STRENGTH;
          o.bg.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0) scale(' + SCALE + ')';
        }
      }
    }
    function onScrollParallax(){ if(!ticking){ ticking = true; requestAnimationFrame(applyParallax); } }
    window.addEventListener('scroll', onScrollParallax, {passive:true});
    window.addEventListener('resize', onScrollParallax, {passive:true});
    applyParallax(); // posición inicial
  }

  // --- Chat WhatsApp interactivo + bot contextual (sección "Mandanos tu lista") ---
  (function(){
    var form  = document.getElementById('wachatForm');
    var input = document.getElementById('wachatInput');
    var body  = document.getElementById('wachatBody');
    var chat  = document.getElementById('wachat');
    var clock = document.getElementById('waClock');
    if(!form || !input || !body) return;

    function pad(n){ return n < 10 ? '0' + n : '' + n; }
    function nowTime(){ var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    function scrollDown(){ body.scrollTop = body.scrollHeight; }
    if(clock) clock.textContent = nowTime();

    function addBubble(text, who, meta){
      var b = document.createElement('div');
      b.className = 'bubble ' + who;
      b.textContent = text;
      if(meta){
        var s = document.createElement('small');
        s.textContent = meta;
        b.appendChild(s);
      }
      body.appendChild(b);
      scrollDown();
      return b;
    }

    // ----- "Cerebro" del bot: interpreta el mensaje (con memoria de contexto) -----
    var lastReply = '';
    var ctx = { items: [] };  // recuerda lo último mencionado para follow-ups
    function pick(arr){
      var c = arr[Math.floor(Math.random() * arr.length)];
      if(arr.length > 1 && c === lastReply){ return pick(arr); }
      lastReply = c; return c;
    }
    function has(t, words){ for(var i=0;i<words.length;i++){ if(t.indexOf(words[i]) !== -1) return true; } return false; }
    function deburr(s){
      s = (s||'').toLowerCase();
      return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s;
    }
    function cap(s){ return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

    // materiales que reconoce (raíz singular; el plural matchea igual)
    var ITEMS = ['cemento','cal','arena','piedra','ladrillo','hierro','varilla','caño','pintura','rodillo',
      'tornillo','clavo','membrana','chapa','viga','bloque','yeso','durlock','placa','cable',
      'grifería','inodoro','canilla','herramienta','taladro','amoladora','cerámico','porcelanato',
      'adhesivo','pastina','aislante','malla','alambre','madera','revoque','pegamento','perfil'];
    function detectItems(t){
      var found = [];
      for(var i=0;i<ITEMS.length;i++){
        if(t.indexOf(deburr(ITEMS[i])) !== -1 && found.indexOf(ITEMS[i]) === -1) found.push(ITEMS[i]);
      }
      return found.slice(0,3);
    }
    function listItems(items){
      if(items.length === 1) return items[0];
      if(items.length === 2) return items[0] + ' y ' + items[1];
      return items.slice(0,-1).join(', ') + ' y ' + items[items.length-1];
    }
    // detecta cantidad + unidad ("20 bolsas", "6 m", "1 palet")
    function extractQty(raw){
      var m = deburr(raw).match(/(\d+(?:[.,]\d+)?)\s*(bolsones|bolsa[s]?|palet[s]?|unidad[es]*|caja[s]?|barra[s]?|chapa[s]?|rollo[s]?|litro[s]?|lts?|kilo[s]?|kg|metros?|mts?|m2|m|u)?/);
      if(!m) return null;
      return { n:m[1], unit:(m[2]||'').replace(/s$/,'') };
    }

    var DIR = 'Pres. Perón 9555, Pablo Podestá';

    // tipo de obra → materiales sugeridos (para asesorar de verdad)
    var PROJECTS = {
      'contrapiso':'arena, cemento y piedra', 'carpeta':'arena y cemento fino',
      'pared':'ladrillos, cemento y arena', 'muro':'ladrillos, cemento y arena',
      'columna':'hierro, estribos, cemento y piedra', 'viga':'hierro, cemento, arena y piedra',
      'platea':'hierro, malla, cemento y piedra', 'losa':'hierro, cemento, arena y piedra',
      'techo':'chapa, perfiles y tornillos', 'piso':'cerámicos, pegamento y pastina',
      'ceramico':'cerámicos, pegamento y pastina', 'revoque':'cal, cemento y arena',
      'vereda':'cemento, arena y piedra', 'baño':'caños, grifería y cerámicos',
      'pintar':'pintura, rodillo, pinceles y enduido', 'parrilla':'ladrillos refractarios y cemento',
      'cerco':'bloques, cemento, arena y hierro', 'cimiento':'hierro, cemento, arena y piedra'
    };
    function detectProject(t){
      for(var k in PROJECTS){ if(t.indexOf(deburr(k)) !== -1) return { k:k, mats:PROJECTS[k] }; }
      return null;
    }

    function botReply(raw){
      var t = ' ' + deburr(raw) + ' ';
      var found = detectItems(t);
      if(found.length) ctx.items = found;                 // memoria de materiales
      var items = found.length ? found : ctx.items;        // follow-ups usan lo anterior
      var itemsTxt = items.length ? listItems(items) : '';
      var qty = extractQty(raw);
      var thisQty = qty ? (qty.n + (qty.unit ? ' ' + qty.unit + (qty.n>1&&qty.unit.length>1?'s':'') : '')) : '';
      if(qty){ ctx.qty = thisQty; } else if(found.length){ ctx.qty = ''; } // material nuevo sin cantidad resetea
      // cantidad efectiva: la de este mensaje, o la recordada si es un follow-up
      var qtyTxt = thisQty || (found.length ? '' : (ctx.qty || ''));

      var isGreet  = has(t,['hola','buenas','buen dia','buenos dias','buenas tardes','buenas noches','que tal','holis','hello','wenas']);
      var isPrice  = has(t,['precio','presupuesto','cuanto','cuesta','sale','vale','cotiz','presupuesta','sale cuanto','valor']);
      var isStock  = has(t,['stock','hay','tienen','tenes','disponible','queda','quedan','consigo','conseguis','tendrian','tendran']);
      var isDeliv  = has(t,['entrega','envio','envian','llevan','reparto','domicilio','flete','mandan','despacho','enviar']);
      var isPickup = has(t,['retiro','retirar','paso a buscar','retira','retiran']);
      var isHours  = has(t,['horario','hora','abren','abierto','cierran','atienden','sabado','domingo','feriado']);
      var isPay    = has(t,['pago','pagar','tarjeta','transferencia','efectivo','debito','credito','cuotas','mercado pago']);
      var isWhere  = has(t,['donde','direccion','ubicad','ubicacion','como llego','como llegar','mapa','quedan uds','quedan ustedes']);
      var isThanks = has(t,['gracias','genial','perfecto','de diez','joya','barbaro','buenisimo']);
      var isBye    = has(t,['chau','nos vemos','luego paso','saludos','adios']);
      var isHelp   = has(t,['asesor','ayuda','no se que','no se cuanto','calcular','recomend','aconsej','que necesito']);

      // 1) ubicación / cómo llegar
      if(isWhere){
        return pick([
          'Estamos en ' + DIR + ' 📍 Te esperamos en el local.',
          'Nos encontrás en ' + DIR + '. Si querés te paso la ubicación de Google Maps 🗺️'
        ]);
      }
      // 2) horarios
      if(isHours){
        return pick([
          'Atendemos de Lunes a Sábado de 8 a 18 hs 🕗 ¡Te esperamos!',
          'Lun a Sáb de 8 a 18 hs. ¿Pasás por el local o lo coordinamos por acá?'
        ]);
      }
      // 3) medios de pago
      if(isPay){
        return pick([
          'Aceptamos efectivo, transferencia y tarjeta 💳 (consultá por cuotas).',
          'Podés pagar en efectivo, transferencia o tarjeta 👌 ¿Cómo te queda mejor?'
        ]);
      }
      // 4) asesoramiento / no sabe cuánto
      if(isHelp && !isPrice){
        return pick([
          '¡Para eso estamos! 👷 Contame qué vas a hacer (m² o tipo de obra) y te calculo los materiales.',
          'Decime el trabajo que tenés que hacer y te digo qué necesitás para que no te falte ni te sobre 📐'
        ]);
      }
      // 5) precio / presupuesto (referencia items + cantidad si los hay)
      if(isPrice){
        if(itemsTxt && qtyTxt){
          return pick([
            'Anotado: ' + qtyTxt + ' de ' + itemsTxt + ' ✅ Te armo el presupuesto y te lo paso en un toque 📝',
            'Por ' + qtyTxt + ' de ' + itemsTxt + ' te cierro el mejor precio 💪 ¿Es con entrega o retiro?'
          ]);
        }
        if(itemsTxt){
          return pick([
            'Por ' + itemsTxt + ' te armo el presupuesto al toque 📝 ¿Qué cantidad llevás?',
            cap(itemsTxt) + ': te paso precio con descuento por volumen. ¿Cuánto necesitás?'
          ]);
        }
        return pick([
          'Te armo el presupuesto sin compromiso 📝 ¿Qué materiales y qué cantidades?',
          'Decime qué necesitás y te paso precio al toque 💬'
        ]);
      }
      // 6) stock / disponibilidad
      if(isStock){
        if(itemsTxt){
          return pick([
            'Sí, ' + itemsTxt + ' tengo en stock ✅ ' + (qtyTxt ? '¿Te reservo ' + qtyTxt + '?' : '¿Qué cantidad llevás?'),
            '¡Justo tengo ' + itemsTxt + '! 💪 ' + (qtyTxt ? 'Te separo ' + qtyTxt + ' 👍' : 'Decime cantidad y te lo reservo.')
          ]);
        }
        return pick([
          '¿Qué producto buscás? Te chequeo el stock al instante ✅',
          'Decime el material y te confirmo disponibilidad en el momento.'
        ]);
      }
      // 7) entrega / retiro
      if(isDeliv){
        return pick([
          'Sí, hacemos entrega en obra 🚚 ' + (itemsTxt ? 'Para ' + itemsTxt + ', ' : '') + '¿a qué zona sería?',
          'Coordinamos entrega o retiro en el local 📦 Decime la dirección y vemos el flete.'
        ]);
      }
      if(isPickup){
        return pick([
          '¡Dale! Lo dejás pago y lo retirás cuando quieras por el local 🏪 (' + DIR + ').',
          'Lo podés retirar por el local 👍 Te aviso cuando esté listo para que no esperes.'
        ]);
      }
      // 8) mencionó materiales (con o sin cantidad)
      if(found.length){
        if(qtyTxt){
          return pick([
            'Anotado: ' + qtyTxt + ' de ' + itemsTxt + ' ✅ ¿Te paso precio y lo reservamos?',
            '¡Tengo ' + itemsTxt + '! 💪 Te separo ' + qtyTxt + '. ¿Con entrega o retiro?'
          ]);
        }
        return pick([
          'Anotado: ' + itemsTxt + ' ✅ Tengo en stock. ¿Qué cantidad de cada uno?',
          '¡Tengo ' + itemsTxt + '! 💪 Pasame las cantidades y te armo el presupuesto.',
          cap(itemsTxt) + ' disponible 👍 ¿Lo retirás o te lo enviamos a la obra? 🚚'
        ]);
      }
      // 8.5) tipo de obra → asesora con materiales típicos (y guarda contexto)
      var proj = detectProject(t);
      if(proj && !found.length){
        ctx.projMats = proj.mats; ctx.projK = proj.k;
        return pick([
          'Para tu ' + proj.k + ' vas a necesitar ' + proj.mats + ' 👷 ¿Te paso precios?',
          'Eso lleva ' + proj.mats + '. Decime los m² y te calculo las cantidades 📐'
        ]);
      }
      // 8.6) afirmación ("dale", "sí", "ok") con contexto → avanza el pedido
      var isAffirm = /^(s[ií]|dale|oka?|de una|obvio|sip|claro|listo|joya|va|buenisimo|de diez)\b/.test(deburr(raw).trim());
      if(isAffirm){
        if(ctx.items.length){
          var pedido = (ctx.qty ? ctx.qty + ' de ' : '') + listItems(ctx.items);
          return pick([
            '¡Genial! Te preparo ' + pedido + ' y te paso el total 📝 ¿Con entrega o lo retirás?',
            'Listo 👍 Lo dejo anotado (' + pedido + '). Te confirmo precio enseguida.'
          ]);
        }
        if(ctx.projMats){
          return pick([
            '¡Dale! Te armo el presupuesto para tu ' + ctx.projK + ' (' + ctx.projMats + ') 📝 ¿Me pasás los m²?',
            'Buenísimo 👍 Para eso necesitás ' + ctx.projMats + '. Decime las medidas y te calculo todo 📐'
          ]);
        }
      }
      // 9) gracias / despedida
      if(isThanks){
        return pick(['¡A vos! 🙌 Cuando quieras avanzamos con el pedido.','¡Genial! Cualquier cosa, acá estoy 💬']);
      }
      if(isBye){
        return pick(['¡Hasta luego! 👋 Te esperamos por el local.','¡Saludos! Cualquier cosa me escribís 💬']);
      }
      // 10) saludo (solo si no hubo otra intención)
      if(isGreet){
        return pick([
          '¡Hola! 👋 ¿Qué estás necesitando? Decime los materiales y te confirmo.',
          '¡Buenas! 🙌 Contame qué buscás y vemos stock, precio y entrega.'
        ]);
      }
      // 11) fallback (no entendió) → pide más datos, sin sonar robot
      return pick([
        'Contame un poco más así te ayudo 👷 ¿Qué material necesitás?',
        'Dale, pasame el producto y la cantidad y te confirmo stock y precio 📋',
        '¿Es para una obra o un arreglo en casa? Decime qué buscás y lo vemos 🔧'
      ]);
    }

    function showTyping(){
      var t = document.createElement('div');
      t.className = 'bubble them typing';
      t.innerHTML = '<i></i><i></i><i></i>';
      body.appendChild(t);
      scrollDown();
      return t;
    }

    form.addEventListener('submit', function(e){
      e.preventDefault();
      var msg = input.value.trim();
      if(!msg) return;
      addBubble(msg, 'me', nowTime() + ' ✓✓');
      input.value = '';
      input.focus();

      var reply = botReply(msg);
      var typing = showTyping();
      // tiempo de "tipeo" proporcional al largo de la respuesta (se siente real)
      var delay = Math.min(2200, 650 + reply.length * 14);
      setTimeout(function(){
        if(typing && typing.parentNode) typing.parentNode.removeChild(typing);
        addBubble(reply, 'them', nowTime());
      }, delay);
    });

    // Mobile / touch: sin tilt por cursor, sólo una animación suave al tocar
    var fineHover = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    if(!fineHover && chat){
      var stage = chat;
      var untap = function(){ chat.classList.remove('tapped'); };
      stage.addEventListener('touchstart', function(){ chat.classList.add('tapped'); }, {passive:true});
      stage.addEventListener('touchend', untap, {passive:true});
      stage.addEventListener('touchcancel', untap, {passive:true});
    }
  })();

  // --- "Ver más productos" en mobile (despliegue fluido) ---
  (function(){
    var grid = document.getElementById('mueveGrid');
    var moreBtn = document.getElementById('mueveMore');
    if(!grid || !moreBtn) return;
    moreBtn.addEventListener('click', function(){
      grid.classList.remove('is-collapsed');
      grid.classList.add('just-expanded');
      moreBtn.setAttribute('aria-expanded', 'true');
      moreBtn.style.display = 'none';
    });
  })();

  // --- Año del footer ---
  document.getElementById('year').textContent = new Date().getFullYear();
})();
