// Página inicial: blocos que entram ao rolar, números que contam até o valor e a linha da trajetória que se preenche.
(() => {
  const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------ números (topo e contadores dos projetos)
  // O valor vem de data-contar; data-formato="mi" escreve "R$ 62,8 mi" (ou "R$ 62.8M" em inglês) e "pct", "+6,6%"
  const numeros = [...document.querySelectorAll("[data-contar]")];
  const casas = (el) => (el.dataset.contar.split(".")[1] || "").length;

  function escrever(el, valor) {
    el.valorAtual = valor;
    const ingles = window.idioma?.atual === "en";
    const n = valor.toLocaleString(ingles ? "en-US" : "pt-BR", { minimumFractionDigits: casas(el), maximumFractionDigits: casas(el) });
    const formatos = { mi: ingles ? `R$ ${n}M` : `R$ ${n} mi`, pct: `+${n}%` };
    el.textContent = formatos[el.dataset.formato] ?? n;
  }

  function contar(el) {
    const alvo = Number(el.dataset.contar);
    if (semMovimento) { escrever(el, alvo); return; }
    const inicio = performance.now();
    const duracao = 1400;
    const passo = (agora) => {
      const t = Math.min((agora - inicio) / duracao, 1);
      const suave = 1 - Math.pow(1 - t, 3);
      escrever(el, t < 1 ? Number((alvo * suave).toFixed(casas(el))) : alvo);
      if (t < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  // Antes de aparecer, cada número fica no zero (sem animação, já no valor final)
  numeros.forEach((el) => escrever(el, semMovimento ? Number(el.dataset.contar) : 0));
  // Trocou o idioma: os números são reescritos com a pontuação do idioma, no ponto em que estão
  document.addEventListener("idioma", () => numeros.forEach((el) => escrever(el, el.valorAtual)));

  // As barras do painel do topo sobem uma depois da outra
  document.querySelectorAll(".pd-barras i").forEach((barra, i) => barra.style.setProperty("--n", i));

  // ------------------------------------------------------------ painel do topo: escolher um mês troca os números
  // Os valores são os do painel Comercial (assets/data/comercial.json), gravados no HTML:
  // o ano inteiro nos data- de .pd-kpis e cada mês no seu botão
  const painelTopo = (() => {
    const figura = document.querySelector(".painel-demo");
    const caixaKpis = figura?.querySelector(".pd-kpis");
    if (!caixaKpis) return null;
    const barras = figura.querySelector(".pd-barras");
    const meses = [...barras.querySelectorAll(".pd-mes")];
    const cartoes = [...caixaKpis.querySelectorAll(".pd-kpi")];
    const titulo = figura.querySelector(".pd-titulo");
    const dica = figura.querySelector(".pd-dica");
    const anoTodo = figura.querySelector(".pd-ano");
    const toque = matchMedia("(hover: none)").matches;

    const MESES = {
      pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
      en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    };
    const TEXTO = {
      pt: {
        painel: "Painel Comercial", faturamento: "Faturamento", ativos: "Clientes ativos", recuperar: "A recuperar",
        noMes: "Clientes", ticket: "Ticket médio", dica: toque ? "Toque num mês" : "Clique num mês", anoTodo: "Ver o ano todo",
        mes: (i) => `${MESES.pt[i]} de 2025`, vsMes: (i) => `vs ${MESES.pt[i].slice(0, 3)}/24`, botao: (i) => `Números de ${MESES.pt[i]} de 2025`,
      },
      en: {
        painel: "Sales dashboard", faturamento: "Revenue", ativos: "Active customers", recuperar: "To win back",
        noMes: "Customers", ticket: "Average ticket", dica: toque ? "Tap a month" : "Click a month", anoTodo: "Show full year",
        mes: (i) => `${MESES.en[i]} 2025`, vsMes: (i) => `vs ${MESES.en[i].slice(0, 3)} '24`, botao: (i) => `Figures for ${MESES.en[i]} 2025`,
      },
    };
    const lingua = () => (window.idioma?.atual === "en" ? "en" : "pt");
    const casasDe = (texto) => (String(texto).split(".")[1] || "").length;
    const numero = (v, casas) => v.toLocaleString(lingua() === "en" ? "en-US" : "pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
    const FORMATOS = {
      mi: (v, casas) => (lingua() === "en" ? `R$ ${numero(v, casas)}M` : `R$ ${numero(v, casas)} mi`),
      inteiro: (v) => numero(v, 0),
      reais: (v) => `R$ ${numero(v, 0)}`,
    };

    /** Os três indicadores do ano todo (i = -1) ou de um mês (0 a 11). */
    function indicadores(i) {
      const d = i < 0 ? caixaKpis.dataset : meses[i].dataset;
      const faturamento = { rotulo: "faturamento", formato: "mi", valor: Number(d.fat), casas: casasDe(d.fat), variacao: Number(d.var), mes: i };
      return i < 0
        ? [faturamento, { rotulo: "ativos", formato: "inteiro", valor: Number(d.clientes) },
           { rotulo: "recuperar", formato: "mi", valor: Number(d.recuperar), casas: casasDe(d.recuperar) }]
        : [faturamento, { rotulo: "noMes", formato: "inteiro", valor: Number(d.clientes) },
           { rotulo: "ticket", formato: "reais", valor: Number(d.ticket) }];
    }

    let escolhido = -1;
    let alvo = indicadores(-1);
    let mostrado = alvo.map((k) => ({ ...k, valor: 0, variacao: k.variacao === undefined ? undefined : 0 }));   // zerado até aparecer
    let entrou = false;
    let quadro = null;

    function desenhar(lista) {
      const T = TEXTO[lingua()];
      lista.forEach((k, n) => {
        const cartao = cartoes[n];
        cartao.querySelector("span").textContent = T[k.rotulo];
        cartao.querySelector("b").textContent = FORMATOS[k.formato](k.valor, k.casas || 0);
        const em = cartao.querySelector("em");
        if (em && k.variacao !== undefined) {
          const v = Number(k.variacao.toFixed(1));
          em.textContent = `${v < 0 ? "−" : "+"}${numero(Math.abs(v), 1)}% ${k.mes < 0 ? "vs 2024" : T.vsMes(k.mes)}`;
          em.classList.toggle("neg", v < 0);
        }
      });
      mostrado = lista;
    }

    /** Leva os números do que está na tela até `para`; quando o tipo do número muda (R$ mi → ticket), troca direto. */
    function animar(para, duracao) {
      cancelAnimationFrame(quadro);
      const de = mostrado;
      const mistura = (s) => para.map((k, n) => {
        const o = de[n];
        if (!o || o.formato !== k.formato) return k;
        const valor = Number((o.valor + (k.valor - o.valor) * s).toFixed(k.casas || 0));
        const variacao = k.variacao === undefined ? undefined : (o.variacao ?? k.variacao) + (k.variacao - (o.variacao ?? k.variacao)) * s;
        return { ...k, valor, variacao };
      });
      if (semMovimento || !duracao) { desenhar(para); return; }
      const inicio = performance.now();
      const passo = (agora) => {
        const t = Math.min((agora - inicio) / duracao, 1);
        desenhar(t < 1 ? mistura(1 - Math.pow(1 - t, 3)) : para);
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    }

    function textos() {
      const T = TEXTO[lingua()];
      titulo.textContent = `${T.painel} · ${escolhido < 0 ? "2025" : T.mes(escolhido)}`;
      dica.textContent = T.dica;
      anoTodo.textContent = T.anoTodo;
      dica.hidden = escolhido >= 0;
      anoTodo.hidden = escolhido < 0;
      meses.forEach((botao, i) => botao.setAttribute("aria-label", T.botao(i)));
    }

    function escolher(i) {
      escolhido = i === escolhido ? -1 : i;   // tocar de novo no mesmo mês volta ao ano todo
      meses.forEach((botao, n) => botao.setAttribute("aria-pressed", String(n === escolhido)));
      barras.classList.toggle("escolhido", escolhido >= 0);
      caixaKpis.setAttribute("aria-live", "polite");   // só depois da contagem inicial, para o leitor de tela não ler cada passo
      entrou = true;
      textos();
      alvo = indicadores(escolhido);
      animar(alvo, 450);
    }

    meses.forEach((botao, i) => botao.addEventListener("click", () => escolher(i)));
    anoTodo.addEventListener("click", () => {
      const antes = escolhido;
      escolher(-1);
      meses[antes]?.focus({ preventScroll: true });   // o botão some; o foco volta para o mês que estava escolhido
    });
    // Trocou o idioma: textos e pontuação no idioma novo, já no valor final
    document.addEventListener("idioma", () => {
      textos();
      if (entrou) { cancelAnimationFrame(quadro); desenhar(alvo); } else desenhar(mostrado);
    });

    textos();
    desenhar(semMovimento ? alvo : mostrado);
    return {
      /** O painel apareceu na tela: os números do ano contam do zero até o valor. */
      entrar() { if (entrou) return; entrou = true; animar(alvo, 1400); },
    };
  })();

  // ------------------------------------------------------------ blocos que entram ao rolar
  const blocos = [...document.querySelectorAll(".revelar")];
  // Irmãos entram em sequência
  for (const bloco of blocos) {
    const irmaos = [...bloco.parentElement.children].filter((el) => el.classList.contains("revelar"));
    bloco.style.setProperty("--atraso", `${irmaos.indexOf(bloco) * 90}ms`);
  }

  function mostrar(el) {
    if (el.classList.contains("revelar")) {
      el.classList.add("visivel");
      // Depois da entrada, sai do controle da animação (o efeito de passar o mouse volta a valer)
      setTimeout(() => el.classList.remove("revelar", "visivel"), 1000 + parseInt(el.style.getPropertyValue("--atraso") || 0, 10));
    }
    el.querySelectorAll("[data-contar]").forEach(contar);
    if (el.matches("[data-contar]")) contar(el);
    if (el.matches(".painel-demo")) painelTopo?.entrar();
  }

  const vigiados = [...blocos, ...document.querySelectorAll(".painel-demo")];
  if (semMovimento || !("IntersectionObserver" in window)) {
    vigiados.forEach(mostrar);
  } else {
    const observador = new IntersectionObserver((entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        observador.unobserve(entrada.target);
        // O painel do topo espera as barras começarem a subir
        if (entrada.target.matches(".painel-demo")) setTimeout(() => mostrar(entrada.target), 500);
        else mostrar(entrada.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    vigiados.forEach((el) => observador.observe(el));
  }

  // ------------------------------------------------------------ barra presa no topo
  // Ganha fundo quando a página rola, marca a seção em que a pessoa está e informa a própria altura ao CSS
  const barraNav = document.querySelector(".barra-nav");
  if (barraNav) {
    const linksNav = [...barraNav.querySelectorAll('.links a[href^="#"]')];
    const secoes = linksNav.map((a) => document.querySelector(a.getAttribute("href")));
    let pedidoNav = null;
    const medir = () => document.documentElement.style.setProperty("--altura-nav", `${barraNav.offsetHeight}px`);
    const atualizarNav = () => {
      pedidoNav = null;
      barraNav.classList.toggle("rolou", scrollY > 8);
      const linha = barraNav.offsetHeight + innerHeight * 0.35;
      let ativa = -1;
      secoes.forEach((secao, i) => { if (secao && secao.getBoundingClientRect().top <= linha) ativa = i; });
      // No fim da página, a última seção (Contato) mesmo que não chegue à linha
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) ativa = secoes.length - 1;
      linksNav.forEach((a, i) => {
        a.classList.toggle("ativo", i === ativa);
        if (i === ativa) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    };
    addEventListener("scroll", () => { if (!pedidoNav) pedidoNav = requestAnimationFrame(atualizarNav); }, { passive: true });
    addEventListener("resize", () => { medir(); atualizarNav(); });
    // A troca de idioma muda a largura dos links, e no celular a altura da barra
    document.addEventListener("idioma", medir);
    medir();
    atualizarNav();
  }

  // ------------------------------------------------------------ WhatsApp com mensagem pronta, no idioma da página
  // (o da seção de contato e o da barra fixa do celular)
  const mensagemWhatsapp = "Olá, Lucas! Vi seu portfólio e gostaria de conversar.";
  for (const whatsapp of document.querySelectorAll("a.whatsapp")) {
    const numero = whatsapp.href;
    const montar = () => { whatsapp.href = `${numero}?text=${encodeURIComponent(window.idioma ? idioma.t(mensagemWhatsapp) : mensagemWhatsapp)}`; };
    document.addEventListener("idioma", montar);
    montar();
  }

  // ------------------------------------------------------------ currículo no idioma da página
  const CURRICULO = { pt: "assets/cv/Lucas-Gama-Curriculo.pdf", en: "assets/cv/Lucas-Gama-Resume.pdf" };
  const linksCurriculo = document.querySelectorAll("a[data-cv]");
  const trocarCurriculo = () => linksCurriculo.forEach((a) => { a.setAttribute("href", CURRICULO[window.idioma?.atual === "en" ? "en" : "pt"]); });
  document.addEventListener("idioma", trocarCurriculo);
  trocarCurriculo();

  // ------------------------------------------------------------ barra fixa do celular (currículo e WhatsApp)
  // Aparece quando os botões do topo saem da tela e some quando chega a seção de contato, que tem os mesmos botões
  const barraFixa = document.querySelector(".contato-fixo");
  const botoesTopo = document.querySelector(".hero .botoes");
  const secaoContato = document.querySelector("#contato");
  if (barraFixa && botoesTopo && secaoContato && "IntersectionObserver" in window) {
    let passouTopo = false;
    let chegouContato = false;
    const atualizarBarra = () => barraFixa.classList.toggle("visivel", passouTopo && !chegouContato);
    new IntersectionObserver(([e]) => { passouTopo = !e.isIntersecting && e.boundingClientRect.top < 0; atualizarBarra(); }).observe(botoesTopo);
    new IntersectionObserver(([e]) => { chegouContato = e.isIntersecting || e.boundingClientRect.top < 0; atualizarBarra(); }).observe(secaoContato);
  }

  // ------------------------------------------------------------ linha da trajetória
  const trajetoria = document.querySelector(".trajetoria");
  if (trajetoria) {
    let pedido = null;
    const atualizar = () => {
      pedido = null;
      const caixa = trajetoria.getBoundingClientRect();
      // A linha acompanha o meio da tela: começa quando o topo da lista passa do meio e enche até o fim dela
      const progresso = semMovimento ? 1 : Math.min(Math.max((innerHeight * 0.6 - caixa.top) / caixa.height, 0), 1);
      trajetoria.style.setProperty("--progresso", progresso.toFixed(3));
    };
    const agendar = () => { if (!pedido) pedido = requestAnimationFrame(atualizar); };
    addEventListener("scroll", agendar, { passive: true });
    addEventListener("resize", agendar);
    atualizar();
  }
})();
