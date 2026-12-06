(function () {
  // ---------- Galería de la ficha de producto ----------
  // Las fotos pasan solas, se pueden deslizar con el dedo y se amplían al tocarlas.
  var main = document.getElementById('main-photo');
  if (main) initGallery(main);

  function el(tag, className, text, label) {
    var node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    if (tag === 'button') node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    return node;
  }

  // Deslizar hacia los lados con el dedo o el mouse.
  function onSwipe(node, move, tap) {
    var start = null;
    node.addEventListener('pointerdown', function (e) {
      if (e.isPrimary && !e.target.closest('button')) start = { x: e.clientX, y: e.clientY };
    });
    node.addEventListener('pointercancel', function () {
      start = null;
    });
    node.addEventListener('pointerup', function (e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) tap();
    });
  }

  function initGallery(main) {
    var SECONDS = 4; // tiempo que se muestra cada foto
    var box = main.parentElement;
    var thumbs = Array.prototype.slice.call(document.querySelectorAll('[data-thumb]'));
    var urls = thumbs.length
      ? thumbs.map(function (t) {
          return t.getAttribute('href');
        })
      : [main.getAttribute('src')];
    var many = urls.length > 1;
    var index = 0;
    var timer = null;
    var hover = false;
    var playing = many && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Visor a pantalla completa con zoom.
    var viewer = el('dialog', 'viewer', '', 'Foto ampliada');
    var stage = el('div', 'viewer-stage');
    var big = el('img', 'viewer-img');
    big.alt = main.alt;
    big.draggable = false;
    main.draggable = false;
    var bar = el('div', 'viewer-bar');
    var zoomOut = el('button', 'gal-btn', '−', 'Alejar');
    var zoomIn = el('button', 'gal-btn', '+', 'Acercar');
    var close = el('button', 'gal-btn', '✕', 'Cerrar');
    bar.append(zoomOut, zoomIn, close);
    stage.appendChild(big);
    viewer.append(stage, bar);
    document.body.appendChild(viewer);

    var play, counter;

    function show(i) {
      index = (i + urls.length) % urls.length;
      main.src = urls[index];
      big.src = urls[index];
      thumbs.forEach(function (t, n) {
        t.classList.toggle('active', n === index);
      });
      if (counter) counter.textContent = index + 1 + ' / ' + urls.length;
      reset();
    }

    function schedule() {
      clearTimeout(timer);
      if (!playing || hover || viewer.open || document.hidden) return;
      timer = setTimeout(function () {
        show(index + 1);
        schedule();
      }, SECONDS * 1000);
    }

    function go(step) {
      show(index + step);
      schedule();
    }

    function drawPlay() {
      play.textContent = playing ? '❚❚' : '▶';
      play.setAttribute('aria-label', playing ? 'Pausar las fotos' : 'Pasar las fotos solas');
    }

    // --- Zoom y arrastre dentro del visor ---
    var scale = 1;
    var x = 0;
    var y = 0;
    var points = new Map();
    var gesture = null;
    var lastTap = 0;

    function draw() {
      var maxX = Math.max(0, (big.offsetWidth * scale - stage.clientWidth) / 2);
      var maxY = Math.max(0, (big.offsetHeight * scale - stage.clientHeight) / 2);
      x = Math.min(maxX, Math.max(-maxX, x));
      y = Math.min(maxY, Math.max(-maxY, y));
      big.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
      stage.classList.toggle('zoomed', scale > 1);
    }

    function reset() {
      scale = 1;
      x = 0;
      y = 0;
      draw();
    }

    // Amplía manteniendo quieto el punto (cx, cy) de la pantalla.
    function zoomTo(next, cx, cy) {
      var r = stage.getBoundingClientRect();
      var px = cx === undefined ? 0 : cx - r.left - r.width / 2;
      var py = cy === undefined ? 0 : cy - r.top - r.height / 2;
      next = Math.min(4, Math.max(1, next));
      x = px - ((px - x) * next) / scale;
      y = py - ((py - y) * next) / scale;
      scale = next;
      draw();
    }

    function measure() {
      var p = Array.from(points.values());
      var a = p[0];
      var b = p[1] || p[0];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    }

    stage.addEventListener('pointerdown', function (e) {
      stage.setPointerCapture(e.pointerId);
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (points.size === 1) gesture = { sx: e.clientX, sy: e.clientY, moved: false, multi: false };
      else gesture.multi = true;
      gesture.last = measure();
    });

    stage.addEventListener('pointermove', function (e) {
      if (!points.has(e.pointerId)) return;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      var now = measure();
      if (Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy) > 8) gesture.moved = true;
      if (points.size > 1 && gesture.last.d) zoomTo((scale * now.d) / gesture.last.d, now.x, now.y);
      if (scale > 1) {
        x += now.x - gesture.last.x;
        y += now.y - gesture.last.y;
        draw();
      }
      gesture.last = now;
    });

    function release(e) {
      if (!points.delete(e.pointerId)) return;
      if (points.size) {
        gesture.last = measure();
        return;
      }
      if (e.type !== 'pointerup' || gesture.multi) return;
      var dx = e.clientX - gesture.sx;
      if (gesture.moved) {
        if (scale === 1 && many && Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        return;
      }
      // Doble toque o doble clic: acercar o volver.
      if (e.timeStamp - lastTap < 300) {
        zoomTo(scale > 1 ? 1 : 2.5, e.clientX, e.clientY);
        lastTap = 0;
      } else {
        lastTap = e.timeStamp;
      }
    }
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);

    stage.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        zoomTo(scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY);
      },
      { passive: false }
    );

    zoomIn.addEventListener('click', function () {
      zoomTo(scale * 1.5);
    });
    zoomOut.addEventListener('click', function () {
      zoomTo(scale / 1.5);
    });
    close.addEventListener('click', function () {
      viewer.close();
    });
    viewer.addEventListener('close', function () {
      reset();
      schedule();
    });

    function open() {
      clearTimeout(timer);
      big.src = urls[index];
      viewer.showModal();
      reset();
    }

    // --- Controles sobre la foto principal ---
    box.classList.add('gallery-live');
    var expand = el('button', 'gal-btn gal-zoom', '⤢', 'Ampliar foto');
    expand.addEventListener('click', open);
    box.appendChild(expand);

    if (many) {
      [
        [-1, '‹', 'Foto anterior', 'gal-prev'],
        [1, '›', 'Foto siguiente', 'gal-next']
      ].forEach(function (c) {
        var arrow = el('button', 'gal-btn ' + c[3], c[1], c[2]);
        arrow.addEventListener('click', function () {
          go(c[0]);
        });
        box.appendChild(arrow);
        var inViewer = el('button', 'gal-btn ' + c[3], c[1], c[2]);
        inViewer.addEventListener('click', function () {
          go(c[0]);
        });
        viewer.appendChild(inViewer);
      });
      counter = el('span', 'gal-count');
      play = el('button', 'gal-btn gal-play');
      play.addEventListener('click', function () {
        playing = !playing;
        drawPlay();
        schedule();
      });
      drawPlay();
      box.append(counter, play);

      viewer.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      });
      // Mientras el mouse está sobre la foto, no cambia.
      box.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        hover = true;
        schedule();
      });
      box.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') return;
        hover = false;
        schedule();
      });
      document.addEventListener('visibilitychange', schedule);
    }

    thumbs.forEach(function (thumb, n) {
      thumb.addEventListener('click', function (event) {
        event.preventDefault();
        show(n);
        schedule();
      });
    });

    onSwipe(
      box,
      function (step) {
        if (many) go(step);
      },
      open
    );

    show(0);
    schedule();
  }

  // Selectores que envían su formulario al cambiar (orden, disponibilidad).
  document.querySelectorAll('select[data-autosubmit]').forEach(function (select) {
    select.addEventListener('change', function () {
      if (select.form) select.form.submit();
    });
  });

  // Confirmación antes de acciones que no se pueden deshacer.
  document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      if (!window.confirm(form.getAttribute('data-confirm'))) event.preventDefault();
    });
  });

  // ---------- Subida de fotos en el panel ----------
  // Cada foto se reduce en el navegador (completa + miniatura). Al volver a dibujarla se pierden
  // los metadatos (ubicación GPS, cámara), y pesa poco: así cabe en el límite de 4,5 MB de Vercel.
  document.querySelectorAll('[data-photo-uploader]').forEach(initUploader);

  function initUploader(root) {
    var input = root.querySelector('[data-photo-input]');
    var list = root.querySelector('[data-photo-list]');
    var status = root.querySelector('[data-photo-status]');
    var form = root.closest('form');
    var submit = form && form.querySelector('button[type="submit"]');
    var max = parseInt(root.getAttribute('data-max'), 10) || 0;
    var fullSide = parseInt(root.getAttribute('data-full'), 10) || 1600;
    var thumbSide = parseInt(root.getAttribute('data-thumb'), 10) || 480;
    var busy = 0;

    function setBusy(delta) {
      busy += delta;
      if (submit) submit.disabled = busy > 0;
    }

    function pendingCount() {
      return list.querySelectorAll('[data-pending]').length;
    }

    function loadImage(file) {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error('no se pudo leer la imagen'));
        };
        img.src = url;
      });
    }

    function readFile(file) {
      if (window.createImageBitmap) {
        return createImageBitmap(file).catch(function () {
          return loadImage(file);
        });
      }
      return loadImage(file);
    }

    function toJpeg(source, maxSide, quality) {
      var scale = Math.min(1, maxSide / Math.max(source.width, source.height));
      var width = Math.max(1, Math.round(source.width * scale));
      var height = Math.max(1, Math.round(source.height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; // los PNG con transparencia quedan sobre fondo blanco
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);
      return new Promise(function (resolve, reject) {
        canvas.toBlob(
          function (blob) {
            blob ? resolve(blob) : reject(new Error('no se pudo procesar la foto'));
          },
          'image/jpeg',
          quality
        );
      });
    }

    function send(blob, variant) {
      return fetch('/admin/fotos?v=' + variant, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: blob,
        credentials: 'same-origin'
      }).then(function (response) {
        return response
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            if (!response.ok || !data.url) throw new Error(data.error || 'no se pudo subir la foto');
            return data.url;
          });
      });
    }

    function addPending(fullUrl, thumbUrl) {
      var item = document.createElement('div');
      item.className = 'photo-item';
      item.setAttribute('data-pending', '');

      var frame = document.createElement('div');
      frame.className = 'photo-frame';
      var img = document.createElement('img');
      img.src = thumbUrl;
      img.alt = 'Foto nueva';
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Nueva';
      frame.appendChild(img);
      frame.appendChild(badge);

      var hidden = document.createElement('input');
      hidden.type = 'hidden';
      hidden.name = 'foto';
      hidden.value = fullUrl + '|' + thumbUrl;

      var actions = document.createElement('div');
      actions.className = 'photo-actions';
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn btn-danger btn-sm';
      remove.setAttribute('data-remove-pending', '');
      remove.textContent = 'Quitar';
      actions.appendChild(remove);

      item.appendChild(frame);
      item.appendChild(hidden);
      item.appendChild(actions);
      list.appendChild(item);
    }

    list.addEventListener('click', function (event) {
      var button = event.target.closest('[data-remove-pending]');
      if (!button) return;
      var item = button.closest('[data-pending]');
      var parts = item.querySelector('input[name="foto"]').value.split('|');
      item.remove();
      // Se borra del almacenamiento (si falla, no pasa nada: solo queda una foto sin usar).
      fetch('/admin/fotos/quitar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ url: parts[0], thumb: parts[1] || '' }),
        credentials: 'same-origin'
      }).catch(function () {});
    });

    input.addEventListener('change', async function () {
      var files = Array.prototype.slice.call(input.files || []);
      input.value = '';
      if (!files.length) return;

      var room = Math.max(0, max - pendingCount());
      var notes = [];
      if (files.length > room) {
        notes.push('Solo caben ' + room + ' foto(s) más en este producto.');
        files = files.slice(0, room);
      }

      setBusy(1);
      var uploaded = 0;
      for (var i = 0; i < files.length; i++) {
        status.textContent = 'Subiendo foto ' + (i + 1) + ' de ' + files.length + '…';
        try {
          var source = await readFile(files[i]);
          var fullBlob = await toJpeg(source, fullSide, 0.82);
          var thumbBlob = await toJpeg(source, thumbSide, 0.78);
          if (source.close) source.close();
          var fullUrl = await send(fullBlob, 'full');
          var thumbUrl = await send(thumbBlob, 'thumb');
          addPending(fullUrl, thumbUrl);
          uploaded++;
        } catch (err) {
          notes.push(files[i].name + ': ' + err.message + '.');
        }
      }
      setBusy(-1);

      var summary = uploaded ? uploaded + ' foto(s) lista(s). Falta guardar el producto.' : '';
      status.textContent = [summary].concat(notes).filter(Boolean).join(' ');
    });
  }
})();
