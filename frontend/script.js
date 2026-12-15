// Envia as medidas do formulário para a API e mostra a classe prevista

const EXEMPLOS = {
  autentica: { variance: 3.6216, skewness: 8.6661, curtosis: -2.8073, entropy: -0.44699 },
  falsa: { variance: -1.3971, skewness: 3.3191, curtosis: -1.3927, entropy: -1.9948 },
};

const formulario = document.getElementById("formulario");
const resultado = document.getElementById("resultado");

function mostrar(texto, classe) {
  resultado.textContent = texto;
  resultado.className = classe;
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const medidas = {};
  for (const [campo, valor] of new FormData(formulario)) {
    medidas[campo] = Number(valor);
  }

  try {
    const resposta = await fetch("/api/predicoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(medidas),
    });

    if (!resposta.ok) {
      mostrar("A API não aceitou os valores informados.", "erro");
      return;
    }

    const predicao = await resposta.json();
    const classe = predicao.classe === 0 ? "autentica" : "falsa";
    mostrar(`Cédula ${predicao.classificacao.toLowerCase()}`, classe);
  } catch {
    mostrar("Não foi possível classificar a cédula. Confira se a API está rodando.", "erro");
  }
});

document.querySelectorAll("[data-exemplo]").forEach((botao) => {
  botao.addEventListener("click", () => {
    const exemplo = EXEMPLOS[botao.dataset.exemplo];
    for (const campo in exemplo) {
      formulario.elements[campo].value = exemplo[campo];
    }
    mostrar("", "");
  });
});
