# Authentica

MVP que classifica cédulas de dinheiro como **autênticas** ou **falsas** a partir de quatro medidas extraídas da imagem da cédula.

O projeto tem três partes:

| Parte | O que faz |
| --- | --- |
| `notebook/` | treina e compara os modelos, e exporta o melhor como `.joblib` |
| `backend/` | API em FastAPI que carrega o modelo e faz as previsões |
| `frontend/` | página simples (HTML, CSS e JavaScript) para digitar as medidas e ver o resultado |

O dataset é o **Banknote Authentication** (UCI): 1.372 cédulas, com as medidas `variance`, `skewness`, `curtosis` e `entropy`. A classe 0 é autêntica e a 1 é falsa.

- **Fonte:** Lohweg, V. (2012). *Banknote Authentication* [Dataset]. UCI Machine Learning Repository.
- **DOI:** https://doi.org/10.24432/C55P57
- **Licença:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Estrutura das pastas

```
authentica/
├── notebook/
│   └── Authentica_Modelo.ipynb   # treino e comparação dos modelos (Colab)
├── dataset/
│   └── banknote_authentication.csv
├── modelo_treinado/
│   └── authentica.joblib         # modelo usado pela API (padronização + KNN)
├── models/
│   ├── dados_teste.csv           # conjunto de teste usado pelo PyTest
│   └── modelo_info.json          # resumo do treino (algoritmo, métricas)
├── backend/
│   ├── main.py                   # rotas da API e arquivos do front-end
│   ├── modelo.py                 # carrega o modelo e classifica
│   ├── schemas.py                # formato dos dados de entrada e saída
│   └── tests/
│       ├── test_modelo.py        # desempenho do modelo
│       └── test_api.py           # integração da API com o modelo
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── requirements.txt
└── pytest.ini
```

## Como rodar

Precisa de Python 3.10 ou mais novo.

**Todos os comandos rodam na raiz do projeto** — a pasta que tem `backend/`, `frontend/` e este `README.md`. Se você abrir o terminal em outro lugar, a API não acha o pacote `backend`.

### 1. Preparar o ambiente (só na primeira vez)

```bash
python -m venv .venv
source .venv/bin/activate        # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Subir a API

Com o ambiente virtual ativado:

```bash
uvicorn backend.main:app --reload
```

Se preferir não ativar o ambiente, chame o Python dele direto (funciona igual e evita o erro "uvicorn: command not found"):

```bash
.venv/bin/python -m uvicorn backend.main:app --reload   # Windows: .venv\Scripts\python -m uvicorn backend.main:app --reload
```

A saída esperada é parecida com esta:

```text
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Application startup complete.
```

### 3. Abrir no navegador

| Endereço | O que tem |
| --- | --- |
| http://localhost:8000 | a página do Authentica |
| http://localhost:8000/docs | documentação automática da API |
| http://localhost:8000/api/health | confirma que a API e o modelo estão no ar |

Para parar o servidor, use `Ctrl+C`.

### Se algo der errado

| Mensagem | O que fazer |
| --- | --- |
| `No module named 'backend'` | você não está na raiz do projeto; entre nela e rode de novo |
| `uvicorn: command not found` | ative o ambiente (`.venv/bin/activate`) ou use `.venv/bin/python -m uvicorn ...` |
| `Address already in use` | a porta 8000 está ocupada; use `--port 8001` e abra `http://localhost:8001` |
| `Modelo não encontrado em .../authentica.joblib` | o arquivo do modelo precisa existir em `modelo_treinado/` |

> O arquivo `modelo_treinado/authentica.joblib` já vai junto no repositório, então a aplicação funciona sem precisar treinar nada.

## Endpoints

| Método | Endpoint | O que faz |
| --- | --- | --- |
| GET | `/api/health` | diz se a API está no ar e qual modelo está carregado |
| GET | `/api/modelo/info` | mostra algoritmo, métricas e data do treino |
| POST | `/api/predicoes` | classifica uma cédula |
| GET | `/api/desempenho` | matriz de confusão e métricas no conjunto de teste |
| GET | `/api/dados` | pontos do treino usados no gráfico |
| GET | `/desempenho` | página "Como o modelo decidiu" |

Exemplo de chamada:

```bash
curl -X POST http://localhost:8000/api/predicoes \
  -H "Content-Type: application/json" \
  -d '{"variance": 3.6216, "skewness": 8.6661, "curtosis": -2.8073, "entropy": -0.44699}'
```

Resposta:

```json
{
  "classe": 0,
  "classificacao": "Autêntica",
  "confianca": 1.0,
  "vizinhos_autenticas": 3,
  "vizinhos_falsas": 0,
  "distancia_media": 0.0,
  "similaridade": "alta"
}
```

### Por que a resposta não mostra só a confiança

Neste dataset as classes são bem separadas, então a probabilidade do modelo fica em 100% quase sempre — um número que não ajuda a decidir nada. O que **varia de cédula para cédula** é a distância até as cédulas conhecidas:

- `vizinhos_autenticas` / `vizinhos_falsas`: como votaram as 3 cédulas mais parecidas do treino;
- `distancia_media`: distância média até esses vizinhos, nas medidas padronizadas;
- `similaridade`: leitura em palavras — **alta** (distância até 0,098, que é a mediana do treino), **média** (até 0,170, o percentil 90) ou **baixa** (acima disso, cédula fora do padrão).

Se a cédula recebida for muito diferente de tudo o que o modelo já viu, o `similaridade` sai **baixa** e a tela avisa que a resposta merece conferência — mesmo que a confiança diga 100%.

## Página "Como o modelo decidiu"

Depois de analisar uma cédula, o link **Ver como o modelo decidiu** abre `/desempenho`, que mostra:

- **o gráfico das cédulas de treino em duas componentes** que resumem as quatro medidas (86,9% da variação), na mesma escala que o KNN usa para comparar — por isso os vizinhos aparecem próximos, como o modelo os vê. A cédula consultada fica destacada, com linhas ligando às três vizinhas usadas na resposta. O gráfico abre já aproximado nelas, tem zoom nos botões (ou na roda do mouse) e pode ser arrastado. Os eixos mantêm a faixa real da base: se a cédula estiver fora dela, o marcador fica preso na borda com um aviso dos valores mínimo e máximo das cédulas conhecidas. Quando a cédula é atípica (similaridade baixa), o gráfico também fica na escala completa — senão o eixo se esticaria e a base viraria uma faixa fina — e o aviso informa a distância até a vizinha mais próxima. O botão **Minha cédula** aproxima no ponto quando for preciso;
- **a lista das três mais parecidas**, com a classe e a distância de cada uma;
- **a matriz de confusão** do conjunto de teste, com acertos na diagonal e os casos de falsificação que passariam como autêntica;
- **as métricas** de acurácia, precisão, recall e F1 para a classe falsa;
- **os dados do modelo**: KNN, 3 vizinhos, padronização, 1.097 cédulas de treino e 275 de teste.

A consulta fica guardada na sessão do navegador (`sessionStorage`), por isso a página abre com os dados da última análise. Sem nenhuma análise, ela mostra os dados do modelo e um convite para classificar uma cédula.

## Notebook de treino

`notebook/Authentica_Modelo.ipynb` é o relatório do modelo: carrega o dataset por URL, analisa os dados, separa treino/teste, treina **KNN, Árvore de Decisão, Naive Bayes e SVM** com pipelines e validação cruzada, compara os resultados e exporta o melhor modelo.

Ele roda no Google Colab do início ao fim, sem precisar subir nenhum arquivo.

> O modelo que a API serve (`modelo_treinado/authentica.joblib`) é o **KNN com 3 vizinhos** exportado da execução no Colab. O notebook fica no repositório como o estudo comparativo dos quatro algoritmos.

## Testes

```bash
pytest
```

O teste do modelo falha se o arquivo `.joblib` for trocado por um modelo pior que os requisitos:

| Métrica | Mínimo exigido |
| --- | --- |
| Acurácia | 0,95 |
| F1 | 0,95 |
| Recall de cédulas falsas | 0,90 |

No modelo atual (**KNN com 3 vizinhos**, depois da padronização), as três ficaram em 1,00 no conjunto de teste. Os limites têm folga de propósito: resultado perfeito em um dataset pequeno pode ser sorte.

## Sobre segurança

O dataset é público e não tem dados pessoais. As boas práticas aplicadas e pensadas para o projeto estão no fim do notebook:

- só trafegar as quatro medidas, nunca a foto da cédula (minimização de dados);
- validar toda entrada com Pydantic antes de chegar ao modelo;
- não expor caminhos internos nem detalhes de erro ao usuário;
- limite de requisições, HTTPS e controle de acesso ao modelo em produção;
- deixar claro que a previsão é uma estimativa, não uma perícia.

## Checklist da entrega

- [x] Notebook executável no Colab, com texto explicando cada etapa
- [x] Aplicação full stack carregando o modelo no back-end
- [x] Front-end com entrada de dados e resultado na tela
- [x] Teste PyTest de desempenho do modelo
- [ ] Vídeo de até 3 minutos mostrando a aplicação em uso
