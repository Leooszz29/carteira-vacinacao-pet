# 🐾 Meu Pet | Carteira de Saúde e Vacinação Digital

Aplicação web responsiva (*Mobile-First*) desenvolvida para centralizar e acompanhar o histórico de saúde, vacinas, medicamentos, evolução de peso e prontuário veterinário de cães em um só lugar.

---

## ✨ Funcionalidades

- **Perfil Completo do Pet:** Cadastro com foto de perfil, galeria de momentos especiais, raça, sexo, pelagem, data de nascimento com cálculo automático de idade, microchip/RGA e status de castração.
- **Dashboard de Alertas Inteligentes:** Painel visual que destaca automaticamente o status das próximas doses (**Em dia**, **Vence em breve** ou **Atrasado**).
- **Controle de Vacinas:** Histórico detalhado de imunizações (V8/V10, Antirrábica, Gripe, Giárdia, Leishmaniose, entre outras), lote, clínica/veterinário e previsão de reforço.
- **Controle de Antipulgas, Carrapatos e Vermífugos:** Registro de medicamentos com cálculo automático da data de reaplicação conforme o ciclo (30, 60 ou 90 dias).
- **Histórico e Gráfico de Peso:** Acompanhamento da evolução do peso ao longo do tempo com gráfico integrado para auxiliar no cálculo correto de dosagens.
- **Prontuário, Alergias e Emergência:** Área de destaque para restrições alimentares/medicamentosas, histórico de consultas e contatos rápidos de emergência.
- **Backup e Impressão:** Exportação e importação dos dados em formato `.json` (armazenados localmente via `localStorage`) e layout otimizado para impressão ou geração de PDF.

---

## 🛠️ Tecnologias Utilizadas

- **HTML5** — Estrutura semântica da aplicação
- **CSS3** — Estilização responsiva (*Mobile-First*) e regras de impressão (`@media print`)
- **JavaScript (ES6+)** — Lógica de alertas, cálculos de datas/idade, gráficos em SVG e persistência no `localStorage`

---

## 📂 Estrutura do Projeto

```text
carteira-vacinacao-pet/
├── index.html      # Estrutura principal e navegação por abas
├── styles.css      # Estilos responsivos e folha de impressão
├── app.js          # Regras de negócio, formulários e localStorage
└── README.md       # Documentação do projeto
```

---

## 🚀 Como Executar Localmente

1. Clone este repositório:
   ```bash
   git clone [https://github.com/Leooszz29/carteira-vacinacao-pet.git](https://github.com/Leooszz29/carteira-vacinacao-pet.git)
   ```
2. Acesse a pasta do projeto:
   ```bash
   cd carteira-vacinacao-pet
   ```
3. Abra o arquivo `index.html` diretamente no navegador (ou utilize a extensão **Live Server** no VS Code).

---

## 👤 Autor

Desenvolvido por **Leonardo Pacheco**.