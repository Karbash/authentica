// Liga o formulário da página com o endpoint POST /api/predicoes

const CAMPOS = ["variance", "skewness", "curtosis", "entropy"];

// Exemplos já preenchidos, para quem não tem as medidas à mão
const EXEMPLOS = {
  autentica: {
    variance: 3.6216,
    skewness: 8.6661,
    curtosis: -2.8073,
    entropy: -0.44699,
  },
  falsa: {
    variance: -1.3971,
    skewness: 3.3191,
    curtosis: -1.3927,
    entropy: -1.9948,
  },
};

const formulario = document.getElementById("formulario");
const botao = document.getElementById("botao");
const resultado = document.getElementById("resultado");
const resultadoClasse = document.getElementById("resultado-classe");
const resultadoConfianca = document.getElementById("resultado-confianca");
const resultadoDetalhe = document.getElementById("resultado-detalhe");
const erro = document.getElementById("erro");

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const medidas = lerMedidas();
  if (!medidas) {
    return;
  }

  esconderErro();
  esconderResultado();
  botao.disabled = true;
  botao.textContent = "Analisando…";

  try {
    const resposta = await fetch("/api/predicoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(medidas),
    });

    if (resposta.status === 422) {
      throw new Error(
        "A API não aceitou os valores. Use apenas números, com ponto no lugar da vírgula.",
      );
    }

    if (!resposta.ok) {
      throw new Error(`A API respondeu com erro ${resposta.status}. Tente de novo.`);
    }

    const predicao = await resposta.json();
    guardarParaDetalhes(medidas, predicao);
    mostrarResultado(predicao);
  } catch (falha) {
    mostrarErro(mensagemDeFalha(falha));
  } finally {
    botao.disabled = false;
    botao.textContent = "Analisar cédula";
  }
});

// Volta o resultado quando o usuário mexe nos campos (controle do usuário)
formulario.addEventListener("input", (evento) => {
  evento.target.removeAttribute("aria-invalid");
});

// Botões de exemplo: preenchem o formulário com valores reais do dataset
document.querySelectorAll("[data-exemplo]").forEach((botaoExemplo) => {
  botaoExemplo.addEventListener("click", () => {
    const exemplo = EXEMPLOS[botaoExemplo.dataset.exemplo];

    CAMPOS.forEach((campo) => {
      const entrada = formulario.elements[campo];
      entrada.value = exemplo[campo];
      entrada.removeAttribute("aria-invalid");
    });

    esconderErro();
    esconderResultado();
    formulario.elements[CAMPOS[0]].focus();
  });
});

// Confere se os quatro campos têm número antes de chamar a API
function lerMedidas() {
  const medidas = {};
  const vazios = [];

  CAMPOS.forEach((campo) => {
    const entrada = formulario.elements[campo];
    const valor = Number(entrada.value);

    if (entrada.value.trim() === "" || !Number.isFinite(valor)) {
      entrada.setAttribute("aria-invalid", "true");
      vazios.push(campo);
    }

    medidas[campo] = valor;
  });

  if (vazios.length > 0) {
    const entrada = formulario.elements[vazios[0]];
    mostrarErro(
      "Preencha as quatro medidas com números. Se estiver usando vírgula, troque por ponto (ex.: 3,62 vira 3.62).",
    );
    entrada.focus();
    return null;
  }

  return medidas;
}

function mostrarResultado(predicao) {
  const autentica = predicao.classificacao === "Autêntica";

  const variante = autentica ? "autentica" : "falsa";

  resultadoClasse.textContent = predicao.classificacao;
  resultadoClasse.className = `resultado-classe ${variante}`;
  resultado.classList.remove("autentica", "falsa");
  resultado.classList.add(variante);
  const confianca = (predicao.confianca * 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  resultadoConfianca.textContent = `Confiança do modelo: ${confianca}%`;
  resultadoDetalhe.textContent = descreverVizinhos(predicao);

  resultado.classList.remove("escondido");
  resultado.focus();
}

function esconderResultado() {
  resultado.classList.add("escondido");
}

// Guarda a última análise para a página "Como o modelo decidiu"
function guardarParaDetalhes(medidas, predicao) {
  try {
    sessionStorage.setItem(
      "authentica:ultima-analise",
      JSON.stringify({ medidas, predicao }),
    );
  } catch {
    // Se o navegador bloquear o armazenamento, a página de detalhes abre sem a consulta
  }
}

// Explica em que o modelo se apoiou, não só o número final
function descreverVizinhos(predicao) {
  if (predicao.distancia_media === null || predicao.distancia_media === undefined) {
    return "";
  }

  const falsas = predicao.vizinhos_falsas;
  const autenticas = predicao.vizinhos_autenticas;
  const total = autenticas + falsas;

  let votos;
  if (falsas === 0) {
    votos = `As ${total} cédulas mais parecidas no treino são autênticas`;
  } else if (autenticas === 0) {
    votos = `As ${total} cédulas mais parecidas no treino são falsas`;
  } else if (falsas === 1) {
    votos = `1 das ${total} cédulas mais parecidas no treino é falsa`;
  } else {
    votos = `${falsas} das ${total} cédulas mais parecidas no treino são falsas`;
  }

  const distancia = predicao.distancia_media.toFixed(3).replace(".", ",");
  const leitura =
    {
      alta: "muito próxima das cédulas conhecidas",
      média: "parecida com as cédulas conhecidas",
      baixa: "diferente das cédulas conhecidas, então a resposta merece conferência",
    }[predicao.similaridade] ?? "";

  return `${votos}. Distância média até elas: ${distancia} — ${leitura}.`;
}

function mostrarErro(texto) {
  erro.textContent = texto;
  erro.classList.remove("escondido");
}

function esconderErro() {
  erro.classList.add("escondido");
}

// Separa "a API recusou" de "a API não está no ar"
function mensagemDeFalha(falha) {
  if (falha.name === "TypeError") {
    return "Não foi possível falar com a API. Confira se o servidor está rodando (uvicorn backend.main:app).";
  }
  return falha.message;
}

// Mostra no rodapé se a API está no ar e qual modelo está carregado
async function carregarEstadoDaApi() {
  const estado = document.getElementById("estado-api");
  const texto = document.getElementById("estado-api-texto");

  try {
    const resposta = await fetch("/api/health");
    if (!resposta.ok) {
      throw new Error();
    }

    const saude = await resposta.json();
    estado.classList.add("no-ar");
    texto.textContent = `API no ar · modelo ${saude.modelo_carregado}`;
  } catch {
    estado.classList.add("fora-do-ar");
    texto.textContent = "API fora do ar — suba com uvicorn backend.main:app";
  }
}

carregarEstadoDaApi();
