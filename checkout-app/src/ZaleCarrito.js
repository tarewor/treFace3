
// Pon esto en la cabecera de tu HTML o en un script antes de que cargue Shopify
window.alert = function () {
    console.log("Alerta interceptada y bloqueada:", arguments);
};


/* ===== MENSAJE DE CONFIRMACIÓN DE DISPONIBILIDAD ===== */

function mostrarAvisoDisponibilidad() {

    // Evitar que se creen varios mensajes
    if (document.getElementById('true-modal-disponibilidad')) return;

    // Crear ventana emergente
    var modal = document.createElement('div');

    modal.id = 'true-modal-disponibilidad';

    modal.innerHTML = `
    <div class="true-modal-contenido" role="dialog"
         aria-modal="true"
         aria-labelledby="true-modal-titulo">

      <div class="true-modal-icono">✓</div>

      <h2 id="true-modal-titulo">
        ¡Gracias por tu compra!
      </h2>

      <p>
        Estamos confirmando la disponibilidad del producto.
        Cuando esté listo te mandaremos un correo.
      </p>

      <button type="button" id="true-modal-cerrar">
        Entendido
      </button>

    </div>
  `;

    // Agregar estilos adaptables
    var estilos = document.createElement('style');

    estilos.id = 'true-modal-estilos';

    estilos.textContent = `
    #true-modal-disponibilidad {
      position: fixed;
      inset: 0;
      z-index: 9999999;
      background: rgba(0,0,0,0.65);
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      box-sizing: border-box;
      font-family: Arial, sans-serif;
    }

    .true-modal-contenido {
      background: #ffffff;
      width: 100%;
      max-width: 420px;
      padding: 35px 25px;
      border-radius: 16px;
      text-align: center;
      box-sizing: border-box;
      box-shadow: 0 10px 40px rgba(0,0,0,0.2);
    }

    .true-modal-icono {
      width: 55px;
      height: 55px;
      border-radius: 50%;
      background: #e8f5ec;
      color: #116530;
      font-size: 32px;
      font-weight: bold;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;
    }

    .true-modal-contenido h2 {
      font-size: 22px;
      color: #111111;
      margin: 0 0 15px;
    }

    .true-modal-contenido p {
      font-size: 15px;
      line-height: 1.6;
      color: #555555;
      margin-bottom: 25px;
    }

    #true-modal-cerrar {
      width: 100%;
      padding: 15px;
      border: none;
      border-radius: 10px;
      background: #116530;
      color: white;
      font-size: 15px;
      font-weight: bold;
      cursor: pointer;
    }

    #true-modal-cerrar:hover {
      background: #0c4e25;
    }

    @media (max-width: 480px) {
      .true-modal-contenido {
        padding: 28px 20px;
        max-width: 100%;
      }

      .true-modal-contenido h2 {
        font-size: 20px;
      }

      .true-modal-contenido p {
        font-size: 14px;
      }
    }
  `;

    document.head.appendChild(estilos);
    document.body.appendChild(modal);

    // Cerrar mensaje
    document.getElementById('true-modal-cerrar')
        .addEventListener('click', function () {
            modal.remove();
        });
}





(function () {
    'use strict';

    var CART_KEY = 'true_local_cart';
    var ultimoSubtotal = null;
    var actualizando = false;

    function getCart() {
        try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; }
        catch (e) { return []; }
    }

    function parsePrice(value) {
        if (typeof value === 'number' && isFinite(value)) return Math.round(value);
        var s = String(value == null ? '' : value).trim();
        if (!s) return 0;
        s = s.replace(/[^\d.,-]/g, '');
        if (!s) return 0;
        var lastComma = s.lastIndexOf(',');
        var lastDot = s.lastIndexOf('.');
        var decimalChar = null;
        if (lastComma > -1 && lastDot > -1) decimalChar = lastComma > lastDot ? ',' : '.';
        else if (lastComma > -1) { if (s.length - lastComma - 1 === 2) decimalChar = ','; }
        else if (lastDot > -1) { if (s.length - lastDot - 1 === 2) decimalChar = '.'; }
        if (decimalChar) {
            var idx = s.lastIndexOf(decimalChar);
            s = s.slice(0, idx).replace(/[.,]/g, '') + '.' + s.slice(idx + 1);
        } else {
            s = s.replace(/[.,]/g, '');
        }
        var n = parseFloat(s);
        return isFinite(n) ? Math.round(n) : 0;
    }

    function formatMoney(n) {
        return '$' + Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });
    }

    function formatMoneyCheckout(n) {
        return '$\u00a0' + Number(n || 0).toLocaleString('es-CO', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function getSubtotal() {
        return getCart().reduce(function (sum, item) {
            return sum + parsePrice(item.price) * (item.quantity || 1);
        }, 0);
    }

    /* ---------- DRAWER (Carrito flotante) ---------- */
    function actualizarDrawer(subtotal) {
        var money = formatMoney(subtotal);
        var rows = document.querySelectorAll('.cart-subtotal-row');
        for (var i = 0; i < rows.length; i++) {
            var price = rows[i].querySelector('.product-price');
            if (price && price.textContent !== money) price.textContent = money;
        }
    }

    /* ---------- CHECKOUT (La solución definitiva para el Subtotal) ---------- */
    function actualizarCheckout(subtotal) {
        var aside = document.querySelector('aside[data-inspector-id="orderSummary"]');
        if (!aside) return;

        var money = formatMoneyCheckout(subtotal);

        // 1. Actualizar el precio total en el botón superior (el que despliega el resumen)
        var btnStrong = aside.querySelector('button strong, .notranslate strong');
        if (btnStrong && btnStrong.textContent.trim() !== money) {
            btnStrong.textContent = money;
        }

        // 2. Escanear TODOS los nodos de texto en el resumen
        var allNodes = aside.querySelectorAll('strong, span, div, p');
        for (var i = 0; i < allNodes.length; i++) {
            var el = allNodes[i];
            // Solo procesamos etiquetas que contengan texto puro (sin más hijos dentro)
            if (el.children.length > 0) continue;

            var text = (el.textContent || '').trim();
            var lowerText = text.toLowerCase();

            // Si el texto parece un valor monetario (tiene $ o números) o dice "Gratis"
            if (/\$/.test(text) || /gratis/i.test(text) || /^\d+/.test(text) || /^COP/.test(text)) {

                // Verificar si este valor pertenece a la fila de "Envío"
                var parentText = (el.parentElement ? el.parentElement.textContent : '').toLowerCase();
                var isEnvio = parentText.indexOf('envío') !== -1 || parentText.indexOf('envio') !== -1;

                if (isEnvio) {
                    // Si es el envío, forzar a "Gratis"
                    if (text !== 'Gratis') el.textContent = 'Gratis';
                } else {
                    // Si es el Subtotal, el Total o cualquier otro monto, forzarlo a nuestro valor real
                    var target = text.indexOf('COP') !== -1 ? 'COP ' + money : money;
                    if (text !== target) {
                        el.textContent = target;
                    }
                }
            }
        }
    }

    /* ---------- RUN ---------- */
    function run() {
        if (actualizando) return;
        actualizando = true;
        try {
            var subtotal = getSubtotal();
            if (subtotal <= 0) return;

            actualizarDrawer(subtotal);
            actualizarCheckout(subtotal);

            if (ultimoSubtotal !== subtotal) {
                console.log('[TRUE] subtotal local reflejado correctamente:', subtotal);
                ultimoSubtotal = subtotal;
            }
        } finally {
            actualizando = false;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run);
    } else {
        run();
    }

    // Refrescar en intervalos
    [300, 800, 1500, 2500, 4000].forEach(function (t) { setTimeout(run, t); });
    setInterval(run, 1000);

    window.addEventListener('storage', function (e) {
        if (e.key === CART_KEY) run();
    });

    /* ---------- MUTATION OBSERVER (Para ganarle a React) ---------- */
    function observar(selector) {
        if (!window.MutationObserver) return;
        var el = document.querySelector(selector);
        if (!el) {
            setTimeout(function () { observar(selector); }, 1000);
            return;
        }
        if (el.__trueWatched) return;
        el.__trueWatched = true;

        var obs = new MutationObserver(function () {
            setTimeout(run, 50);
        });
        obs.observe(el, { childList: true, subtree: true, characterData: true });
    }

    observar('aside[data-inspector-id="orderSummary"]');
    observar('.cart-subtotal-row');

    if (window.MutationObserver) {
        var bodyObs = new MutationObserver(function () {
            observar('aside[data-inspector-id="orderSummary"]');
            observar('.cart-subtotal-row');
        });
        bodyObs.observe(document.body, { childList: true, subtree: true });
    }

    window.trueCartTest = function () {
        var sub = getSubtotal();
        console.log('[TRUE] subtotal calculado:', sub, formatMoneyCheckout(sub));
        run();
        return sub;
    };
})();