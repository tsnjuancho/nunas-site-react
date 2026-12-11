(async () => {
  const PROYECTO = "nunas-site";
  const API = "https://api.nunas.site";
  const CANTIDAD = 15;
  const REUSAR_COMPROBANTES = false;

  const FS = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents`;
  const BASE = `projects/${PROYECTO}/databases/(default)/documents`;

  const nombres = ["Valeria Mora", "Andrés Solano", "Daniela Jiménez", "Luis Fernando Rojas", "María José Vargas", "Carlos Quesada", "Sofía Chaves", "Diego Alfaro", "Camila Brenes", "José Pablo Arias", "Natalia Castro", "Esteban Ulate", "Fernanda Salazar", "Ricardo Méndez", "Paula Herrera", "Gabriel Monge", "Mariana Calderón", "Sebastián Núñez"];
  const notas = ["", "", "Para un cumpleaños, si pueden poner una velita", "Entregar después de las 2 pm", "Es un regalo, sin factura dentro de la caja", "", "Alergia a las almendras", "Retiro en el local", "Llamar antes de llegar", "", "Para la oficina, son para compartir", ""];
  const bancos = ["Banco Ficticio de Prueba", "Banco Imaginario S.A.", "Cooperativa Demo R.L."];

  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const crc = (n) => "₡" + n.toLocaleString("es-CR").replace(/,/g, " ");
  const fecha = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); return d.toISOString().slice(0, 10); };

  const valor = (v) => {
    if (typeof v === "string") return { stringValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(valor) } };
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, valor(x)])) } };
  };
  const leer = (f) => {
    if ("stringValue" in f) return f.stringValue;
    if ("integerValue" in f) return Number(f.integerValue);
    if ("doubleValue" in f) return f.doubleValue;
    if ("booleanValue" in f) return f.booleanValue;
    return null;
  };

  const resp = await fetch(`${FS}/products?pageSize=100`);
  const productos = ((await resp.json()).documents || [])
    .map((d) => ({ id: d.name.split("/").pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, f]) => [k, leer(f)])) }))
    .filter((p) => p.active && typeof p.price === "number" && p.price > 0);
  if (!productos.length) return console.error("No hay productos activos en Firestore.");
  console.log(`Productos activos: ${productos.length}`);

  const comprobante = (pedido) => {
    const c = document.createElement("canvas");
    c.width = 720; c.height = 1280;
    const g = c.getContext("2d");
    const ref = String(rand(100000000, 999999999));
    g.fillStyle = "#f4f6f8"; g.fillRect(0, 0, 720, 1280);
    g.fillStyle = pick(["#1f4e79", "#2e6b4f", "#6b2e5b"]); g.fillRect(0, 0, 720, 220);
    g.fillStyle = "#fff"; g.font = "bold 40px sans-serif"; g.fillText(pick(bancos), 48, 110);
    g.font = "26px sans-serif"; g.fillText("SINPE Móvil · Transferencia exitosa", 48, 165);
    g.fillStyle = "#2e9e5b"; g.beginPath(); g.arc(360, 330, 60, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 12; g.beginPath(); g.moveTo(328, 332); g.lineTo(352, 356); g.lineTo(396, 306); g.stroke();
    g.fillStyle = "#1c1c1c"; g.textAlign = "center"; g.font = "bold 64px sans-serif"; g.fillText(crc(pedido.deposit), 360, 490);
    g.textAlign = "left";
    const filas = [
      ["Origen", pedido.customerName],
      ["Teléfono origen", pedido.phone.replace(/(\d{4})(\d{4})/, "$1-$2")],
      ["Destino", "Nuna's"],
      ["Descripción", `Adelanto pedido ${pedido.customerName.split(" ")[0]}`],
      ["Referencia", ref],
      ["Fecha", new Date().toLocaleString("es-CR")],
    ];
    filas.forEach(([k, v], i) => {
      const y = 600 + i * 90;
      g.fillStyle = "#6b6b6b"; g.font = "24px sans-serif"; g.fillText(k, 48, y);
      g.fillStyle = "#1c1c1c"; g.font = "bold 30px sans-serif"; g.fillText(v, 48, y + 38);
      g.fillStyle = "#e1e4e8"; g.fillRect(48, y + 58, 624, 2);
    });
    g.save(); g.translate(360, 760); g.rotate(-0.5);
    g.fillStyle = "rgba(200,0,0,0.18)"; g.font = "bold 70px sans-serif"; g.textAlign = "center";
    g.fillText("DOCUMENTO SIMULADO", 0, 0); g.font = "bold 44px sans-serif"; g.fillText("SIN VALIDEZ · PRUEBA", 0, 70);
    g.restore();
    g.fillStyle = "#8a8a8a"; g.font = "22px sans-serif"; g.textAlign = "center";
    g.fillText("Comprobante ficticio generado para pruebas del sistema", 360, 1230);
    return new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  };

  const subir = async (blob) => {
    for (;;) {
      const body = new FormData();
      body.append("comprobante", blob, "comprobante.jpg");
      const r = await fetch(`${API}/api/comprobantes`, { method: "POST", body });
      if (r.ok) return (await r.json()).archivo;
      if (r.status === 429) {
        console.warn("Límite de 5 comprobantes cada 10 minutos. Esperando 10 min y medio... deja la pestaña abierta.");
        await pausa(630000);
        continue;
      }
      throw new Error(`Error subiendo comprobante: ${r.status} ${await r.text()}`);
    }
  };

  const crear = async (pedido) => {
    for (let intento = 0; intento < 5; intento++) {
      const r = await fetch(`${FS}/counters/orders`);
      const existe = r.ok;
      const contador = existe ? await r.json() : null;
      const numero = existe ? Number(contador.fields.next.integerValue) + 1 : 1;
      const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[b % 62]).join("");
      const writes = [
        {
          update: { name: `${BASE}/counters/orders`, fields: { next: valor(numero) } },
          currentDocument: existe ? { updateTime: contador.updateTime } : { exists: false },
        },
        {
          update: { name: `${BASE}/orders/${id}`, fields: Object.fromEntries(Object.entries({ ...pedido, number: numero, status: "Por aprobar" }).map(([k, v]) => [k, valor(v)])) },
          updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
          currentDocument: { exists: false },
        },
      ];
      const c = await fetch(`${FS}:commit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writes }) });
      if (c.ok) return numero;
      const err = await c.text();
      if (c.status === 400 || c.status === 409 || err.includes("FAILED_PRECONDITION")) { await pausa(400); continue; }
      throw new Error(`Error creando pedido: ${c.status} ${err}`);
    }
    throw new Error("No se pudo asignar número de pedido después de varios intentos.");
  };

  const archivos = [];
  for (let i = 0; i < CANTIDAD; i++) {
    const lineas = [];
    const usados = new Set();
    for (let k = 0; k < rand(1, 3); k++) {
      const p = pick(productos);
      if (usados.has(p.id)) continue;
      usados.add(p.id);
      const q = rand(1, 6);
      lineas.push({ productId: p.id, name: p.name, quantity: q, unitPrice: p.price, subtotal: p.price * q });
    }
    const total = lineas.reduce((s, l) => s + l.subtotal, 0);
    const pedido = {
      customerName: pick(nombres),
      phone: String(pick([6, 7, 8])) + String(rand(1000000, 9999999)),
      deliveryDate: fecha(rand(2, 25)),
      notes: pick(notas),
      items: lineas,
      total,
      deposit: Math.round(total * 0.5),
    };
    try {
      let archivo;
      if (REUSAR_COMPROBANTES && archivos.length >= 5) archivo = archivos[i % 5];
      else { archivo = await subir(await comprobante(pedido)); archivos.push(archivo); }
      const numero = await crear({ ...pedido, comprobante: archivo });
      console.log(`Pedido #${numero} · ${pedido.customerName} · ${crc(total)} (adelanto ${crc(pedido.deposit)})`);
    } catch (e) {
      console.error(e);
      break;
    }
  }
  console.log("Listo.");
})();
