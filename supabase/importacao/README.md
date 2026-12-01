# Importação da planilha de custos

Origem: `Tabela de Custos Receitas de Amor.xlsx` (planilha usada pela sócia).

## Como rodar

1. Supabase → **SQL Editor** → cole o conteúdo de [`planilha_socia.sql`](planilha_socia.sql) → **Run**.
2. A última consulta mostra o custo de cada receita importada, para conferir.
3. Pode rodar de novo sem medo: nada é duplicado. Ingrediente com o mesmo nome e unidade só tem o custo atualizado; receita que já existe fica como está.

## O que entra

- **134 ingredientes** da aba "Tabela Ingredientes" (custo por g/ml/un = CUSTO ÷ PESO).
- **30 embalagens e etiquetas** tiradas das fichas técnicas (marcadas como "não é alimento").
- **54 receitas base**, uma por ficha técnica, com 381 linhas de ingredientes.

Nomes foram padronizados para a busca do app funcionar (ex.: "Acúcar"/"Açucar" → "Açúcar", "Parmessão" → "Parmesão", "Guanache" → "Ganache", "Oleo" → "Óleo", espaços duplos removidos).

## Confira com a sócia

- **"Farinha - Mix Sem Glúten" sem número.** Várias fichas usam esse nome, que não existe na tabela de ingredientes. Por causa do PROCV aproximado, a planilha acabava cobrando o preço do **Mix Low Carb (R$ 53/kg)**. Na importação essas fichas usam o **Mix Sem Glúten 01 (R$ 26/kg)**, confirmado com a sócia, por isso o custo delas ficou menor que na planilha: Base Bolo de Chocolate, Brownie Intenso, Strogonoff, Brownie Bits, Cookie Brownie, Matilda, Biscoito de Parmesão, Cupcake, Caseirinhos (Laranja, Chocolate), Biscoitos Amanteigados, Mini Cookies, Tortinhas/Tortas de Frango. Se o certo for outro mix, é só trocar o ingrediente na receita pelo app.
- **Peso das receitas (rendimento em g).** A planilha conta rendimento em unidades, o app em gramas. Para as receitas de base (mix de farinha, fermento, leite condensado, manteiga de coco, extrato, recheio de frango, ganache, crocante, mousse) o peso veio da ficha. Brownie Intenso, Matilda e Barras Low Carb também tinham o peso. Nas demais, o peso é **estimado** pela soma crua dos ingredientes (ovo = 50 g). O custo por unidade não depende disso, mas a tabela nutricional sim: vale pesar depois de pronto e corrigir.
- **Ingredientes repetidos na mesma ficha** (massa + cobertura, por exemplo) foram somados numa linha só.
- **Custos de produtos feitos em casa** (Fermento Caseiro, Mix de farinhas, Leite Condensado etc.) entram com o valor da tabela de ingredientes, que inclui mão de obra e custo fixo. A receita base correspondente mostra só o custo dos ingredientes.
- Base - Brownie: peso 1001 na planilha, considerado 1000.
- Diversos - Ácido Cítrico: peso 1001 na planilha, considerado 1000.
- Diversos - Canela: peso 1001 na planilha, considerado 1000.
- Enzima Lactase: a planilha diz UNIDADES, mas as fichas usam em gramas; importado em g.
- Tâmaras Medjool: a ficha "Medjool Brazil" usava R$ 27/kg (desatualizado); a tabela diz R$ 61,20/kg, e foi esse o valor usado.
- "Frutas - Banana Prata" só aparece nas fichas de banana; foi criada com R$ 9/kg (valor da ficha).
- Ficha "Mix de Tempero Biscoito" não importada: cópia idêntica da ficha "Manteiga de Coco" (ficha não preenchida).

## Avisos por receita

- **Brownie Low Carb (kilo)**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Chocolate - Amargo 70% Lowcarb, Chocolate - Cacau Vermelho, Leite - Creme de Leite Italac
- **Brownie Intenso**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Chocolate - Amargo 56%
- **Strogonoff de Brownie**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Chocolate - Amargo 56%
- **Cookie Brownie**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Chocolate - Amargo 56%
- **Brownie Mel**: Açúcar - Cristal Orgânico com quantidade 0: ignorado; aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Chocolate - Amargo 56%, Chocolate - Cacau Vermelho
- **Matilda Brownie**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Chocolate - Amargo 56%
- **Barras de Chocolate**: Chocolate - Amargo 56% com quantidade 0: ignorado; Chocolate - Amargo 70% com quantidade 0: ignorado; Chocolate - Ao leite 47% com quantidade None: ignorado
- **Cupcake Laranja**: sem peso em gramas para: Frutas - Laranja (unidade)
- **Caseirinho Laranja**: sem peso em gramas para: Frutas - Laranja (unidade)
- **Caseirinho Fubá Cozido - Coco**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Leite - Coco em pó - Premium, Água Mineral
- **Caseirinho Fubá Cozido - Goiabada**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Água Mineral
- **Caseirinho Chocolate - Chocolate**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Açúcar - Cristal Orgânico, Gordura - Óleo de Coco, Chocolate - Cacau Vermelho, Água Mineral
- **Caseirinho Chocolate - Coco**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Leite - Coco em pó - Premium, Água Mineral
- **Bolo de Baunilha**: aparece mais de uma vez (massa/recheio/cobertura), quantidades somadas: Água Mineral
- **Torta Mousse de Amendoim**: sem peso em gramas para: Base - Bolo Chocolate - 25cm

## Dados das fichas que o app ainda não guarda

Os sabores (produto vendido) não foram criados, para não duplicar o que já existe no catálogo. Estes são os números de cada ficha para cadastrar os sabores (no app, um sabor = 1 unidade: **gramas da receita por unidade** = peso ÷ rendimento):

| Ficha | Rendimento | Peso (g) | g por unidade | Custo/un (planilha) | Preço consumidor | Preço atacado | Tempo (min) |
|---|---|---|---|---|---|---|---|
| Pão de Queijo | 6 (un) | 3684 * | 614 | R$ 16,00 | R$ 44,97 | R$ 35,21 | 60 |
| Base Bolo de Chocolate | 8 (Aro 15cm) · 4 (Aro 20cm) · 2 (Aro 25cm) | 924 * | 116 | — | — | — | 30 |
| Coraccino | 41 (un) | 1223 * | 30 | R$ 4,76 | R$ 11,91 | R$ 10,48 | 90 |
| Brownie Low Carb | 12 (un) | 857 * | 71 | R$ 11,16 | R$ 25,33 | R$ 22,32 | 60 |
| Brownie Low Carb (kilo) | 1.1 (un) | 1132 * | 1029 | — | — | — | 60 |
| Brownie Intenso | 20 (un) · 1000 (Rendimento Total) | 1000 | 50 | R$ 6,29 | R$ 20,56 | R$ 15,09 | 60 |
| Strogonoff de Brownie | 24 (un) | 3371 * | 140 | R$ 9,52 | R$ 26,66 | R$ 20,95 | 60 |
| Mousse de Chocolate | 8 (un) | 734 * | 92 | R$ 8,50 | R$ 20,40 | R$ 17,00 | 30 |
| Brownie Bits | 30 (un) | 2208 * | 74 | R$ 8,14 | R$ 22,37 | R$ 17,90 | 60 |
| Cookie Brownie | 18 (un) | 1462 * | 81 | R$ 7,60 | R$ 22,81 | R$ 18,25 | 60 |
| Brownie Mel | 20 (un) | 2575 * | 129 | R$ 11,20 | R$ 25,43 | R$ 22,40 | 80 |
| Matilda Brownie | 14 (Fatias) · 2.5 (Kilo) | 2500 | 179 | R$ 14,10 | R$ 39,48 | R$ 32,71 | 60 |
| Barras de Chocolate Low Carb | 12 (un) | 600 | 50 | R$ 3,63 | R$ 14,51 | R$ 12,70 | 30 |
| Barras de Chocolate | 12 (un) | 600 * | 50 | R$ 6,26 | R$ 13,76 | R$ 12,51 | 30 |
| Medjool Brazil | 16 (Brigadeiros) | 510 * | 32 | R$ 6,21 | R$ 15,02 | R$ 13,03 | 60 |
| Choco Cream | 20 (Brigadeiros) | 624 * | 31 | R$ 5,72 | R$ 14,29 | R$ 12,58 | 60 |
| Maracujazinho | 30 (Brigadeiros) | 1201 * | 40 | R$ 5,99 | R$ 15,02 | R$ 12,57 | 60 |
| Brasileirinhos | 21 (Brigadeiros) | 715 * | 34 | R$ 5,44 | R$ 14,96 | R$ 10,88 | 60 |
| Bombom Escocês | 35 (Brigadeiros) · 0.78 (Recheio) | 1910 * | 55 | R$ 5,54 | R$ 16,06 | R$ 13,85 | 30 |
| Brigadeiro Amendoim | 10 (Brigadeiros) · 0.2 (Recheio) | 565 * | 56 | R$ 6,08 | R$ 14,59 | R$ 12,16 | 30 |
| Cocada Cremosa | 7 (Brigadeiros) · 0.2 (Recheio) | 735 * | 105 | R$ 8,71 | R$ 20,91 | R$ 17,43 | 30 |
| Doce de Leite ao Caramelo | 5 (Brigadeiros) | 800 * | 160 | R$ 11,13 | R$ 25,05 | R$ 22,27 | 10 |
| Doce de Leite - Cremoso | 6 (Brigadeiros) | 1000 * | 167 | R$ 10,82 | R$ 25,32 | R$ 21,64 | 10 |
| Crocante de Amendoim | 7 (un) | 710 * | 101 | R$ 6,90 | R$ 16,56 | R$ 13,80 | 25 |
| Biscoito de Parmesão | 30 (un) | 1434 * | 48 | R$ 4,07 | R$ 9,78 | R$ 8,15 | 40 |
| Cupcake Laranja | 37 (un) | 920 * | 25 | R$ 2,28 | R$ 5,71 | R$ 5,02 | 30 |
| Caseirinho Laranja | 2 (un) | 1020 * | 510 | R$ 34,46 | R$ 75,81 | R$ 75,81 | 20 |
| Caseirinho Chocolate | 2 (un) | 1320 * | 660 | R$ 37,99 | R$ 83,58 | R$ 75,98 | 30 |
| Caseirinho Fubá Cozido - Coco | 4 (un) | 1587 * | 397 | R$ 20,58 | R$ 35,40 | R$ 28,40 | 40 |
| Caseirinho Fubá Cozido - Goiabada | 4 (un) | 1545 * | 386 | R$ 18,17 | R$ 36,35 | R$ 32,71 | 40 |
| Caseirinho Pamonha | 2 (un) | 914 * | 457 | R$ 33,59 | R$ 67,19 | R$ 73,91 | 40 |
| Bolo de Banana - Individual | 12 (un) | 1585 * | 132 | R$ 6,79 | R$ 16,30 | R$ 13,58 | 40 |
| Caseirinho Banana | 4 (un) | 1585 * | 396 | R$ 21,04 | R$ 50,49 | R$ 42,08 | 40 |
| Caseirinho Chocolate - Chocolate | 4 (un) | 3178 * | 794 | R$ 31,91 | R$ 70,21 | R$ 159,57 | 20 |
| Caseirinho Chocolate - Coco | 2 (un) | 1154 * | 577 | R$ 41,12 | R$ 41,12 | R$ 32,90 | 40 |
| Bolo de Baunilha | 4 (un) | 1545 * | 386 | R$ 18,17 | R$ 54,52 | R$ 25,08 | 40 |
| Biscoitos Amanteigados | 20 (un) | 1034 * | 52 | R$ 9,12 | R$ 13,67 | R$ 11,40 | 120 |
| Mini - Cookies | 54 (un) | 1729 * | 32 | R$ 3,30 | R$ 5,57 | R$ 4,46 | 60 |
| Tortinhas Low Carb | 12 (un) | 781 * | 65 | R$ 8,59 | R$ 15,24 | R$ 11,65 | 60 |
| Tortinhas Frango | 13 (un) | 2260 * | 174 | R$ 11,75 | R$ 17,62 | R$ 15,94 | 60 |
| Tortas Médias Frango | 4 (un) | 2920 * | 730 | R$ 49,41 | R$ 81,53 | R$ 69,18 | 60 |
| Torta Mousse de Amendoim | 1.7 (un) | 950 * | 559 | R$ 137,07 | R$ 178,19 | R$ 178,19 | 40 |
| Brigadeiro Festa | 21 (Brigadeiros) | 495 * | 24 | R$ 2,13 | R$ 4,69 | R$ 4,26 | 20 |

\* peso estimado.

Base Bolo de Chocolate: rende 8 aros de 15 cm, 4 de 20 cm ou 2 de 25 cm.

## Não importado

- Aba **Empório Receitas de Amor** (revenda de flocos de batata, ghee, queijos) e o controle de **gastos mensais**: o app não tem essas telas.
- Aba **Medias de Conversão** (1 colher de sopa de psyllium = 2 g etc.): sem campo no app.
- Mão de obra, custo operacional e % de lucro de cada ficha (o app calcula só o custo dos ingredientes).
- Abas Planilha1 a 8 e AJUDA: rascunhos e textos soltos.
