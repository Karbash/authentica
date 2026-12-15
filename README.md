# Authentica

MVP de Engenharia de Sistemas de Software Inteligentes. O projeto classifica cédulas como **autênticas** ou **falsas** a partir de quatro medidas extraídas da imagem da cédula.

Dataset: [Banknote Authentication](https://doi.org/10.24432/C55P57) (UCI, licença CC BY 4.0), com 1.372 cédulas. Classe 0 = autêntica, 1 = falsa.

## Estrutura

```
authentica/
├── notebook/Authentica_Modelo.ipynb   # treino, comparação e exportação do modelo
├── dataset/banknote_authentication.csv
├── modelo/
│   ├── authentica.joblib              # modelo exportado pelo notebook (SVM)
│   └── dados_teste.csv                # conjunto de teste usado no PyTest
├── backend/
│   ├── main.py                        # API FastAPI
│   ├── modelo.py                      # carga do modelo e classificação
│   ├── schemas.py                     # entrada e saída da API
│   └── tests/                         # testes de desempenho do modelo e da API
├── frontend/                          # HTML, CSS e JavaScript
├── requirements.txt
└── pytest.ini
```

## Notebook

[Abrir no Google Colab](https://colab.research.google.com/github/Karbash/authentica/blob/main/notebook/Authentica_Modelo.ipynb)

O notebook carrega o dataset por URL, treina KNN, Árvore de Classificação, Naive Bayes e SVM com pipelines e validação cruzada, compara os resultados e exporta o melhor modelo (`authentica.joblib`) e o conjunto de teste (`dados_teste.csv`). Para atualizar o modelo da aplicação, copie esses dois arquivos para a pasta `modelo/`.

## Como rodar a aplicação

Precisa de Python 3.10 ou mais novo. Rode os comandos na raiz do projeto.

```bash
python -m venv .venv
source .venv/bin/activate        # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn backend.main:app --reload
```

Depois abra http://localhost:8000. A documentação automática da API fica em http://localhost:8000/docs.

Exemplo de chamada direta à API:

```bash
curl -X POST http://localhost:8000/api/predicoes \
  -H "Content-Type: application/json" \
  -d '{"variance": 3.6216, "skewness": 8.6661, "curtosis": -2.8073, "entropy": -0.44699}'
```

```json
{"classe": 0, "classificacao": "Autêntica"}
```

## Teste do modelo

```bash
pytest
```

`backend/tests/test_modelo.py` carrega o `.joblib` e avalia o modelo no conjunto de teste. Se o arquivo for trocado por um modelo que não atenda aos requisitos, o teste falha:

| Métrica | Mínimo |
| --- | --- |
| Acurácia | 0,95 |
| F1 | 0,95 |
| Recall das cédulas falsas | 0,90 |

O recall das falsas tem um mínimo próprio porque deixar uma cédula falsa passar como autêntica é o erro mais grave. Os valores mínimos ficam abaixo do resultado atual (1,00 em todas) porque o conjunto de teste é pequeno.

`backend/tests/test_api.py` confere se a API devolve a classe correta para uma cédula autêntica e uma falsa e se recusa entradas incompletas.

## Segurança

A reflexão sobre Desenvolvimento de Software Seguro (minimização de dados, anonimização, validação de entrada, integridade do modelo) está no final do notebook.

## Vídeo

Link do vídeo de apresentação: _adicionar antes da entrega_
