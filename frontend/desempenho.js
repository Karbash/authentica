// Página que explica a decisão do modelo: vizinhos, matriz de confusão e dados do treino

const CHAVE_DA_SESSAO = "authentica:ultima-analise";

const CORES = {
  autentica: "#1c6b54",
  falsa: "#a8392e",
  consulta: "#1b2622",
  grade: "#e4e9e5",
  texto: "#5b6b64",
};

const MEDIDAS = [
  ["variance", "Variância"],
  ["skewness", "Assimetria"],
  ["curtosis", "Curtose"],
  ["entropy", "Entropia"],
];

const grafico = {
  svg: null,
  pontos: [],
  consulta: null,
  vizinhos: [],
  limites: null, // área de todos os dados
  vista: null, // área mostrada agora
  largura: 720,
  altura: 420,
  margem: { topo: 18, direita: 20, baixo: 48, esquerda: 64 },
};

iniciar();

async function iniciar() {
  verificarEstadoDaApi();

  const analise = await garantirAnaliseAtualizada(lerAnaliseDaSessao());
  mostrarConsulta(analise);
  mostrarVizinhos(analise);

  let dados;
  let info;

  try {
    [dados, info] = await Promise.all([
      buscarJson("/api/dados"),
      buscarJson("/api/desempenho"),
    ]);
  } catch {
    document.getElementById("consulta-resumo").textContent =
      "Não foi possível carregar os dados do modelo. Confira se a API está no ar.";
    return;
  }

  prepararGrafico(dados.pontos, analise, dados);
  mostrarMatriz(info);
  mostrarModelo(info);
}

async function buscarJson(caminho, opcoes = {}) {
  const resposta = await fetch(caminho, opcoes);
  if (!resposta.ok) {
    throw new Error(`A API respondeu ${resposta.status} em ${caminho}`);
  }
  return resposta.json();
}

// A análise guardada na sessão pode ser de antes de o gráfico existir, ou de
// uma versão anterior da API. Nesse caso o servidor calcula de novo.
async function garantirAnaliseAtualizada(analise) {
  if (!analise?.medidas) {
    return analise;
  }

  const predicao = analise.predicao ?? {};
  const vizinhos = predicao.vizinhos ?? [];
  const temCoordenadas =
    predicao.ponto &&
    vizinhos.length > 0 &&
    vizinhos.every((vizinho) => vizinho.componente_1 !== undefined);

  if (temCoordenadas) {
    return analise;
  }

  try {
    const nova = await buscarJson("/api/predicoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(analise.medidas),
    });
    return { ...analise, predicao: nova };
  } catch {
    return analise;
  }
}

function lerAnaliseDaSessao() {
  try {
    const guardado = sessionStorage.getItem(CHAVE_DA_SESSAO);
    return guardado ? JSON.parse(guardado) : null;
  } catch {
    return null;
  }
}

/* ---------- Sua consulta ---------- */

function mostrarConsulta(analise) {
  const resumo = document.getElementById("consulta-resumo");
  const medidas = document.getElementById("consulta-medidas");
  const vazia = document.getElementById("consulta-vazia");

  if (!analise || !analise.predicao) {
    resumo.classList.add("escondido");
    vazia.classList.remove("escondido");
    medidas.classList.add("escondido");
    return;
  }

  const { predicao, medidas: valores } = analise;
  const total = predicao.vizinhos_autenticas + predicao.vizinhos_falsas;

  resumo.innerHTML =
    `<strong>${predicao.classificacao}</strong> · ` +
    `${predicao.vizinhos_falsas} de ${total} vizinhos são falsas · ` +
    `similaridade ${predicao.similaridade ?? "—"}`;

  medidas.innerHTML = MEDIDAS.map(
    ([campo, nome]) =>
      `<div><dt>${nome}</dt><dd>${formatarNumero(valores[campo])}</dd></div>`,
  ).join("");
}

function mostrarVizinhos(analise) {
  const lista = document.getElementById("vizinhos");
  const vizinhos = analise?.predicao?.vizinhos ?? [];

  if (vizinhos.length === 0) {
    lista.classList.add("escondido");
    return;
  }

  const itens = vizinhos
    .map((vizinho) => {
      const nome = vizinho.classe === 0 ? "autêntica" : "falsa";
      const cor = vizinho.classe === 0 ? "autentica" : "falsa";
      return `<li>
        <span class="marca ${cor}" aria-hidden="true"></span>
        Cédula <strong>${nome}</strong>
        <span class="vizinho-distancia">distância ${formatarNumero(
          vizinho.distancia,
        )}</span>
      </li>`;
    })
    .join("");

  lista.innerHTML = `<p class="vizinhos-titulo">As três mais parecidas do treino</p>
    <ul>${itens}</ul>`;
  lista.classList.remove("escondido");
}

/* ---------- Gráfico com zoom ---------- */

function prepararGrafico(pontos, analise, dados) {
  grafico.svg = document.getElementById("grafico");
  grafico.pontos = pontos;
  grafico.consulta = analise?.medidas ?? null;
  grafico.pontoDaConsulta = analise?.predicao?.ponto ?? null;
  grafico.vizinhos = analise?.predicao?.vizinhos ?? [];
  grafico.predicao = analise?.predicao ?? null;

  const explicacao = document.getElementById("explicacao-plano");
  if (explicacao && dados?.explicacao) {
    explicacao.textContent = `os dois eixos resumem ${(dados.explicacao * 100)
      .toFixed(1)
      .replace(".", ",")}% da variação das quatro medidas`;
  }

  const xs = pontos.map((p) => p.componente_1);
  const ys = pontos.map((p) => p.componente_2);

  // faixa real das cédulas conhecidas (os eixos não se esticam para fora dela)
  grafico.extremosDaBase = {
    xMin: Math.min(...xs),
    xMax: Math.max(...xs),
    yMin: Math.min(...ys),
    yMax: Math.max(...ys),
  };

  const base = grafico.extremosDaBase;
  const folgaX = (base.xMax - base.xMin) * 0.05 || 1;
  const folgaY = (base.yMax - base.yMin) * 0.05 || 1;

  grafico.limites = {
    xMin: base.xMin - folgaX,
    xMax: base.xMax + folgaX,
    yMin: base.yMin - folgaY,
    yMax: base.yMax + folgaY,
  };

  const ponto = grafico.pontoDaConsulta;
  grafico.foraDaFaixa = ponto
    ? ponto.componente_1 < base.xMin ||
      ponto.componente_1 > base.xMax ||
      ponto.componente_2 < base.yMin ||
      ponto.componente_2 > base.yMax
    : false;

  // Aproxima na consulta só quando ela é parecida com as conhecidas; se for
  // atípica (similaridade baixa) ou estiver fora da faixa, mostra a escala real
  // — senão os eixos se esticam e a base vira uma faixa fina no meio do gráfico
  const parecida =
    grafico.predicao?.similaridade === "alta" ||
    grafico.predicao?.similaridade === "média";

  grafico.vista =
    parecida && grafico.vizinhos.length > 0 && !grafico.foraDaFaixa
      ? vistaNosVizinhos()
      : vistaComConsulta();

  mostrarAviso();
  definirDimensoes();
  ligarControles();
  desenharGrafico();
}

function mostrarAviso() {
  const aviso = document.getElementById("aviso-fora");
  const base = grafico.extremosDaBase;
  const predicao = grafico.predicao;

  if (!grafico.consulta || !base) {
    aviso.classList.add("escondido");
    return;
  }

  if (grafico.foraDaFaixa) {
    aviso.innerHTML =
      `Esta cédula fica fora da faixa das cédulas conhecidas, então o gráfico ` +
      `foi ampliado para mostrar a posição real dela. Use ` +
      `<strong>Minha cédula</strong> para aproximar nos vizinhos.`;
    aviso.classList.remove("escondido");
    return;
  }

  if (predicao?.similaridade === "baixa") {
    const vizinho = predicao.vizinhos?.[0];
    aviso.innerHTML =
      `Esta cédula está longe das conhecidas: a mais parecida está a ` +
      `${formatarNumero(vizinho?.distancia ?? 0)} de distância medida com as ` +
      `quatro medidas (similaridade baixa). O gráfico fica na escala completa para a base ` +
      `não virar uma faixa fina — use <strong>Minha cédula</strong> para ` +
      `aproximar nos vizinhos.`;
    aviso.classList.remove("escondido");
    return;
  }

  aviso.classList.add("escondido");
}

// Deixa o gráfico mais alto no celular, onde a largura é pouca
function definirDimensoes() {
  const larguraDisponivel = grafico.svg.parentElement.clientWidth || 720;

  if (larguraDisponivel < 560) {
    grafico.largura = 380;
    grafico.altura = 380;
    grafico.margem = { topo: 16, direita: 14, baixo: 44, esquerda: 52 };
  } else {
    grafico.largura = 720;
    grafico.altura = 420;
    grafico.margem = { topo: 18, direita: 20, baixo: 48, esquerda: 64 };
  }

  grafico.svg.setAttribute("viewBox", `0 0 ${grafico.largura} ${grafico.altura}`);
}

// faixa das cédulas conhecidas, ampliada se preciso para a consulta caber na
// posição real (sem prender o marcador em canto nenhum)
function vistaComConsulta() {
  const base = grafico.limites;
  const ponto = grafico.pontoDaConsulta;

  if (!ponto) {
    return { ...base };
  }

  const folgaX = (base.xMax - base.xMin) * 0.05;
  const folgaY = (base.yMax - base.yMin) * 0.05;

  return {
    xMin: Math.min(base.xMin, ponto.componente_1 - folgaX),
    xMax: Math.max(base.xMax, ponto.componente_1 + folgaX),
    yMin: Math.min(base.yMin, ponto.componente_2 - folgaY),
    yMax: Math.max(base.yMax, ponto.componente_2 + folgaY),
  };
}

function vistaNosVizinhos() {
  const pontosDaVista = [grafico.pontoDaConsulta, ...grafico.vizinhos].filter(Boolean);
  const xs = pontosDaVista.map((p) => p.componente_1);
  const ys = pontosDaVista.map((p) => p.componente_2);

  const base = grafico.extremosDaBase;
  const larguraBase = base.xMax - base.xMin;
  const alturaBase = base.yMax - base.yMin;

  // margem proporcional, com piso em 18% da base: sem exagerar no zoom nem
  // deixando a vista enorme quando a cédula está longe dos vizinhos
  const largura = Math.max((Math.max(...xs) - Math.min(...xs)) * 0.6, larguraBase * 0.06);
  const altura = Math.max((Math.max(...ys) - Math.min(...ys)) * 0.6, alturaBase * 0.06);
  const centroX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const centroY = (Math.max(...ys) + Math.min(...ys)) / 2;

  return {
    xMin: centroX - largura,
    xMax: centroX + largura,
    yMin: centroY - altura,
    yMax: centroY + altura,
  };
}

// mesma escala nos dois eixos: sem isso um ponto parece perto só porque o eixo
// vertical está comprimido
function igualarEscala(vista) {
  const larguraUtil = grafico.largura - grafico.margem.esquerda - grafico.margem.direita;
  const alturaUtil = grafico.altura - grafico.margem.topo - grafico.margem.baixo;

  const unidadesPorPixel = Math.max(
    (vista.xMax - vista.xMin) / larguraUtil,
    (vista.yMax - vista.yMin) / alturaUtil,
  );

  const centroX = (vista.xMin + vista.xMax) / 2;
  const centroY = (vista.yMin + vista.yMax) / 2;
  const meiaLargura = (unidadesPorPixel * larguraUtil) / 2;
  const meiaAltura = (unidadesPorPixel * alturaUtil) / 2;

  return {
    xMin: centroX - meiaLargura,
    xMax: centroX + meiaLargura,
    yMin: centroY - meiaAltura,
    yMax: centroY + meiaAltura,
  };
}

function desenharGrafico() {
  grafico.vista = igualarEscala(grafico.vista);

  const { svg, pontos, vizinhos, vista, largura, altura, margem } = grafico;
  const consulta = grafico.pontoDaConsulta;

  const larguraUtil = largura - margem.esquerda - margem.direita;
  const alturaUtil = altura - margem.topo - margem.baixo;

  const escalaX = (valor) =>
    margem.esquerda + ((valor - vista.xMin) / (vista.xMax - vista.xMin)) * larguraUtil;

  const escalaY = (valor) =>
    altura - margem.baixo - ((valor - vista.yMin) / (vista.yMax - vista.yMin)) * alturaUtil;

  const visivel = (x, y) =>
    x >= vista.xMin && x <= vista.xMax && y >= vista.yMin && y <= vista.yMax;

  const partes = [];

  // grade e valores dos eixos
  for (let passo = 0; passo <= 4; passo += 1) {
    const valorX = vista.xMin + (passo / 4) * (vista.xMax - vista.xMin);
    const x = escalaX(valorX);
    partes.push(
      `<line x1="${x}" y1="${margem.topo}" x2="${x}" y2="${altura - margem.baixo}"
        stroke="${CORES.grade}" />`,
      `<text x="${x}" y="${altura - margem.baixo + 17}" text-anchor="middle"
        font-size="${largura < 560 ? 9 : 11}" fill="${CORES.texto}">${numeroCurto(valorX)}</text>`,
    );

    const valorY = vista.yMin + (passo / 4) * (vista.yMax - vista.yMin);
    const y = escalaY(valorY);
    partes.push(
      `<line x1="${margem.esquerda}" y1="${y}" x2="${largura - margem.direita}" y2="${y}"
        stroke="${CORES.grade}" />`,
      `<text x="${margem.esquerda - 8}" y="${y + 4}" text-anchor="end"
        font-size="${largura < 560 ? 9 : 11}" fill="${CORES.texto}">${numeroCurto(valorY)}</text>`,
    );
  }

  // cédulas do treino
  const raio = largura < 560 ? 3.4 : 3;
  pontos.forEach((ponto) => {
    if (!visivel(ponto.componente_1, ponto.componente_2)) {
      return;
    }
    const cor = ponto.classe === 0 ? CORES.autentica : CORES.falsa;
    partes.push(
      `<circle cx="${escalaX(ponto.componente_1).toFixed(1)}" cy="${escalaY(
        ponto.componente_2,
      ).toFixed(1)}" r="${raio}" fill="${cor}" fill-opacity="0.5" />`,
    );
  });

  // linhas e vizinhos
  // posição real da cédula: nada de prender no canto. Se ela estiver fora da
  // área visível, não é desenhada e o aviso indica o botão "Minha cédula"
  let posicaoConsulta = null;

  if (consulta) {
    const x = escalaX(consulta.componente_1);
    const y = escalaY(consulta.componente_2);
    const dentro =
      x >= margem.esquerda &&
      x <= largura - margem.direita &&
      y >= margem.topo &&
      y <= altura - margem.baixo;

    if (dentro) {
      posicaoConsulta = { x, y };
    }
  }

  if (posicaoConsulta) {
    vizinhos.forEach((vizinho) => {
      partes.push(
        `<line x1="${posicaoConsulta.x.toFixed(1)}" y1="${posicaoConsulta.y.toFixed(1)}"
          x2="${escalaX(vizinho.componente_1).toFixed(1)}" y2="${escalaY(
            vizinho.componente_2,
          ).toFixed(1)}" stroke="${CORES.consulta}" stroke-opacity="0.4"
          stroke-dasharray="4 4" />`,
      );
    });

    // distância escrita ao lado de cada vizinho, alternando acima/abaixo para
    // não encavalar quando dois ficam próximos
    vizinhos.forEach((vizinho, indice) => {
      const cor = vizinho.classe === 0 ? CORES.autentica : CORES.falsa;
      const cx = escalaX(vizinho.componente_1);
      const cy = escalaY(vizinho.componente_2);
      const deslocamentoY = indice % 2 === 0 ? -10 : 16;

      partes.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${
          raio + 3.5
        }" fill="#fff" stroke="${cor}" stroke-width="2.5" />`,
        `<text x="${(cx + 10).toFixed(1)}" y="${(cy + deslocamentoY).toFixed(1)}"
          font-size="${largura < 560 ? 9 : 10}" fill="${CORES.texto}"
          stroke="#ffffff" stroke-width="3" paint-order="stroke">
          ${vizinho.distancia.toFixed(2).replace(".", ",")}
        </text>`,
      );
    });

    const raioDiamante = largura < 560 ? 12 : 10;
    partes.push(
      `<path d="M ${posicaoConsulta.x} ${posicaoConsulta.y - raioDiamante}
        L ${posicaoConsulta.x + raioDiamante} ${posicaoConsulta.y}
        L ${posicaoConsulta.x} ${posicaoConsulta.y + raioDiamante}
        L ${posicaoConsulta.x - raioDiamante} ${posicaoConsulta.y} Z"
        fill="#ffffff" stroke="${CORES.consulta}" stroke-width="2.5" />`,
    );

    const pertoDaDireita = posicaoConsulta.x > largura - margem.direita - 96;
    partes.push(
      `<text x="${posicaoConsulta.x + (pertoDaDireita ? -18 : 18)}"
        y="${posicaoConsulta.y + 4}" text-anchor="${pertoDaDireita ? "end" : "start"}"
        font-size="${largura < 560 ? 10 : 11}" font-weight="600"
        fill="${CORES.consulta}" stroke="#ffffff" stroke-width="3"
        paint-order="stroke">sua cédula</text>`,
    );
  }

  partes.push(
    `<text x="${largura / 2}" y="${altura - 8}" text-anchor="middle"
      font-size="${largura < 560 ? 10 : 12}" fill="${CORES.texto}">Componente 1</text>`,
    `<text x="14" y="${altura / 2}" text-anchor="middle"
      font-size="${largura < 560 ? 10 : 12}" fill="${CORES.texto}"
      transform="rotate(-90 14 ${altura / 2})">Componente 2</text>`,
  );

  svg.innerHTML = partes.join("");

  document.getElementById("legenda-grafico").innerHTML =
    `<span class="chave" style="--cor:${CORES.autentica}">cédula autêntica</span>
     <span class="chave" style="--cor:${CORES.falsa}">cédula falsa</span>
     ${posicaoConsulta ? '<span class="chave chave-consulta">sua cédula</span>' : ""}`;
}

function numeroCurto(valor) {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/* ---------- Zoom e arrasto ---------- */

function ligarControles() {
  const svg = grafico.svg;

  document.getElementById("zoom-mais").addEventListener("click", () => aplicarZoom(0.7));
  document.getElementById("zoom-menos").addEventListener("click", () => aplicarZoom(1 / 0.7));
  document.getElementById("zoom-tudo").addEventListener("click", () => {
    aplicarVista({ ...grafico.limites });
  });

  const botaoMinhaCedula = document.getElementById("zoom-consulta");
  botaoMinhaCedula.disabled = !grafico.consulta;
  botaoMinhaCedula.addEventListener("click", () => {
    if (grafico.consulta) {
      aplicarVista(vistaNosVizinhos());
    }
  });

  svg.addEventListener(
    "wheel",
    (evento) => {
      evento.preventDefault();
      aplicarZoom(evento.deltaY < 0 ? 0.85 : 1 / 0.85, posicaoNoGrafico(evento));
    },
    { passive: false },
  );

  let arrastando = null;

  svg.addEventListener("pointerdown", (evento) => {
    // sem isto o navegador começa a selecionar os textos do gráfico ao arrastar
    evento.preventDefault();
    arrastando = { x: evento.clientX, y: evento.clientY };
    svg.setPointerCapture(evento.pointerId);
  });

  svg.addEventListener("pointermove", (evento) => {
    if (!arrastando) {
      return;
    }

    const caixa = svg.getBoundingClientRect();
    const { margem, largura, altura } = grafico;
    const passoX = (grafico.vista.xMax - grafico.vista.xMin) / (largura - margem.esquerda - margem.direita);
    const passoY = (grafico.vista.yMax - grafico.vista.yMin) / (altura - margem.topo - margem.baixo);

    const deslocamentoX = ((evento.clientX - arrastando.x) / caixa.width) * largura * passoX;
    const deslocamentoY = ((evento.clientY - arrastando.y) / caixa.height) * altura * passoY;

    grafico.vista = {
      xMin: grafico.vista.xMin - deslocamentoX,
      xMax: grafico.vista.xMax - deslocamentoX,
      yMin: grafico.vista.yMin + deslocamentoY,
      yMax: grafico.vista.yMax + deslocamentoY,
    };

    arrastando = { x: evento.clientX, y: evento.clientY };
    desenharGrafico();
  });

  svg.addEventListener("pointerup", () => {
    arrastando = null;
  });

  svg.addEventListener("pointercancel", () => {
    arrastando = null;
  });

  let espera = null;
  window.addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      definirDimensoes();
      desenharGrafico();
    }, 150);
  });
}

// vista pedida, sem deixar sair muito da área dos dados
function aplicarVista(nova) {
  const { limites } = grafico;
  const folgaX = (limites.xMax - limites.xMin) * 1.5;
  const folgaY = (limites.yMax - limites.yMin) * 1.5;

  grafico.vista = {
    xMin: Math.max(nova.xMin, limites.xMin - folgaX),
    xMax: Math.min(nova.xMax, limites.xMax + folgaX),
    yMin: Math.max(nova.yMin, limites.yMin - folgaY),
    yMax: Math.min(nova.yMax, limites.yMax + folgaY),
  };
  desenharGrafico();
}

// fator < 1 aproxima; centro em coordenadas de dados
function aplicarZoom(fator, centro = null) {
  const { vista, limites } = grafico;
  const meio = centro ?? {
    x: (vista.xMin + vista.xMax) / 2,
    y: (vista.yMin + vista.yMax) / 2,
  };

  const novo = {
    xMin: meio.x + (vista.xMin - meio.x) * fator,
    xMax: meio.x + (vista.xMax - meio.x) * fator,
    yMin: meio.y + (vista.yMin - meio.y) * fator,
    yMax: meio.y + (vista.yMax - meio.y) * fator,
  };

  if (novo.xMax - novo.xMin < 0.4 || novo.yMax - novo.yMin < 0.4) {
    return;
  }

  grafico.vista = {
    xMin: Math.max(novo.xMin, limites.xMin - 1),
    xMax: Math.min(novo.xMax, limites.xMax + 1),
    yMin: Math.max(novo.yMin, limites.yMin - 1),
    yMax: Math.min(novo.yMax, limites.yMax + 1),
  };
  desenharGrafico();
}

function posicaoNoGrafico(evento) {
  const { svg, vista, largura, altura, margem } = grafico;
  const caixa = svg.getBoundingClientRect();
  const xRelativo = ((evento.clientX - caixa.left) / caixa.width) * largura;
  const yRelativo = ((evento.clientY - caixa.top) / caixa.height) * altura;

  return {
    x:
      vista.xMin +
      ((xRelativo - margem.esquerda) / (largura - margem.esquerda - margem.direita)) *
        (vista.xMax - vista.xMin),
    y:
      vista.yMin +
      ((altura - margem.baixo - yRelativo) / (altura - margem.topo - margem.baixo)) *
        (vista.yMax - vista.yMin),
  };
}

/* ---------- Matriz de confusão ---------- */

function mostrarMatriz(info) {
  const { rotulos, valores } = info.matriz_confusao;
  const maior = Math.max(...valores.flat());

  document.getElementById("resumo-teste").textContent =
    `${info.total_teste} cédulas ficaram fora do treino e foram usadas só agora: ` +
    `${valores[0][0] + valores[1][1]} respostas certas.`;

  const linhas = valores
    .map((linha, i) => {
      const celulas = linha
        .map((valor, j) => {
          if (valor === 0) {
            return '<td class="vazia">0</td>';
          }
          const acerto = i === j;
          const intensidade = maior ? 0.14 + 0.5 * (valor / maior) : 0.14;
          const fundo = acerto
            ? `rgba(28, 107, 84, ${intensidade})`
            : `rgba(168, 57, 46, ${intensidade})`;
          return `<td style="background:${fundo}">${valor}</td>`;
        })
        .join("");
      return `<tr><th scope="row">${rotulos[i]}</th>${celulas}</tr>`;
    })
    .join("");

  document.getElementById("matriz").innerHTML = `
    <thead>
      <tr><td></td><th colspan="2" scope="colgroup">Previsto</th></tr>
      <tr><td></td><th scope="col">${rotulos[0]}</th><th scope="col">${rotulos[1]}</th></tr>
    </thead>
    <tbody>${linhas}</tbody>`;

  const metricas = [
    ["Acurácia", info.metricas.acuracia, "acertos no total"],
    ["Precisão (falsas)", info.metricas.precisao_falsas, "quando diz falsa, acerta"],
    ["Recall (falsas)", info.metricas.recall_falsas, "das falsas, quantas acha"],
    ["F1 (falsas)", info.metricas.f1_falsas, "equilíbrio dos dois"],
  ];

  document.getElementById("estatisticas").innerHTML = metricas
    .map(
      ([nome, valor, nota]) => `
      <div class="estatistica">
        <span class="estatistica-nome">${nome}</span>
        <span class="estatistica-valor">${(valor * 100).toFixed(1).replace(".", ",")}%</span>
        <span class="estatistica-nota">${nota}</span>
      </div>`,
    )
    .join("");
}

/* ---------- Modelo ---------- */

function mostrarModelo(info) {
  const parametros = info.parametros ?? {};
  const linhas = [
    ["Algoritmo", info.algoritmo],
    ["Vizinhos comparados", parametros.n_neighbors ?? "—"],
    ["Padronização", parametros.padronizacao ?? "—"],
    ["Cédulas de treino", info.total_treino],
    ["Cédulas de teste", info.total_teste],
  ];

  document.getElementById("dados-modelo").innerHTML = linhas
    .map(([nome, valor]) => `<div><dt>${nome}</dt><dd>${valor}</dd></div>`)
    .join("");
}

/* ---------- Utilidades ---------- */

function formatarNumero(valor) {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 5 });
}

async function verificarEstadoDaApi() {
  const estado = document.getElementById("estado-api");
  const texto = document.getElementById("estado-api-texto");

  try {
    const saude = await buscarJson("/api/health");
    estado.classList.add("no-ar");
    texto.textContent = `API no ar · modelo ${saude.modelo_carregado}`;
  } catch {
    estado.classList.add("fora-do-ar");
    texto.textContent = "API fora do ar — suba com uvicorn backend.main:app";
  }
}
