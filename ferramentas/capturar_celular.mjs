// Gera as prévias de celular da página inicial (assets/img/celular_*.webp): abre cada página interativa
// num Chrome sem janela, com tela de 360 px, e fotografa os quatro primeiros indicadores e o primeiro gráfico.
// Com o site rodando em http://localhost:5500 (python -m http.server 5500), na pasta do portfólio:
//   node ferramentas/capturar_celular.mjs assets/img webp financeiro rh compras comercial excel
// O Chrome pode ser indicado pela variável CHROME.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const CHROME = process.env.CHROME || "C:/Users/lucas/AppData/Local/Google/Chrome/Application/chrome.exe";
const PORTA = 9333;
const [, , saida, formato, ...paginas] = process.argv;
mkdirSync(saida, { recursive: true });
const perfil = join(tmpdir(), "portfolio-captura-chrome");
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let lista = null;
  for (let i = 0; i < 50 && !lista; i++) {
    try { lista = await (await fetch(`http://127.0.0.1:${PORTA}/json/list`)).json(); } catch { await dormir(200); }
  }
  const alvo = lista.find((t) => t.type === "page");
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r, e) => { ws.onopen = r; ws.onerror = e; });
  let n = 0;
  const pendentes = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pendentes.has(m.id)) { const { r, e } = pendentes.get(m.id); pendentes.delete(m.id); m.error ? e(new Error(JSON.stringify(m.error))) : r(m.result); }
  };
  const cdp = (method, params = {}) => new Promise((r, e) => { const id = ++n; pendentes.set(id, { r, e }); ws.send(JSON.stringify({ id, method, params })); });

  await cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 800, deviceScaleFactor: 2, mobile: true });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  for (const pagina of paginas) {
    await cdp("Page.navigate", { url: `http://localhost:5500/${pagina}.html` });
    await dormir(4500);   // dados, gráficos e as animações de entrada do ECharts
    // A prévia mostra os quatro primeiros indicadores e o primeiro gráfico, sem as caixas de explicação
    await cdp("Runtime.evaluate", { expression: `(() => {
      const estilo = document.createElement("style");
      estilo.textContent = ".kpis > :nth-child(n+5) { display: none !important; } .explica { display: none !important; }";
      document.head.append(estilo);
    })()` });
    await dormir(1200);   // o gráfico se ajusta ao novo tamanho do cartão
    const { result } = await cdp("Runtime.evaluate", { returnByValue: true, expression: `(() => {
      const aba = document.querySelector("section.aba:not([hidden])");
      const k = aba.querySelector(".kpis"), g = aba.querySelector(".cartao-grafico");
      const a = k.getBoundingClientRect(), b = g.getBoundingClientRect();
      return { y: Math.round(a.top + scrollY - 14), h: Math.round(b.bottom - a.top + 28), kpis: Math.round(a.height), grafico: Math.round(b.height), w: innerWidth };
    })()` });
    const r = result.value;
    const foto = await cdp("Page.captureScreenshot", { format: formato, quality: formato === "webp" ? 82 : undefined, captureBeyondViewport: true,
      clip: { x: 0, y: r.y, width: r.w, height: r.h, scale: 1 } });
    const arquivo = join(saida, `celular_${pagina}.${formato}`);
    writeFileSync(arquivo, Buffer.from(foto.data, "base64"));
    console.log(pagina, JSON.stringify(r), arquivo);
  }
  ws.close();
} finally {
  chrome.kill();
}
