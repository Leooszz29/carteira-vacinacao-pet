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
- **Sincronização segura:** Login por e-mail, dados persistidos no Supabase com Row Level Security e fotos privadas no Storage, sincronizados entre dispositivos.
- **Backup e Impressão:** Exportação e importação validada de dados em formato `.json` e layout otimizado para impressão ou geração de PDF.

---

## 🛠️ Tecnologias Utilizadas

- **HTML5** — Estrutura semântica da aplicação
- **CSS3** — Estilização responsiva (*Mobile-First*) e regras de impressão (`@media print`)
- **JavaScript (ES6+)** — Lógica de alertas, cálculos de datas/idade, gráficos em SVG e integração com Supabase
- **Supabase** — Autenticação, PostgreSQL com RLS e bucket privado para fotos
- **PWA** — Manifest, ícones instaláveis e Service Worker com cache restrito aos ativos locais

---

## 📂 Estrutura do Projeto

```text
carteira-vacinacao-pet/
├── index.html      # Estrutura principal e navegação por abas
├── styles.css      # Estilos responsivos e folha de impressão
├── app.js          # Regras de negócio, formulários e StorageService
├── sw.js           # Cache dos ativos locais e atualização controlada do PWA
├── manifest.json   # Escopo, instalação e ícones do PWA
├── icon-180.png    # Ícone de toque para iOS
├── icon-192.png    # Ícone Android
├── icon-512.png    # Ícone Android e maskable
├── icon.svg        # Favicon e ícone vetorial
├── supabase-config.js # URL do projeto e chave anon pública
├── schema.sql      # Tabelas, políticas RLS e bucket de fotos
└── README.md       # Documentação do projeto
```

---

## ☁️ Configuração do Supabase

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No painel, abra **Project Settings → API** e copie a **Project URL** e a chave **anon/public**.
3. Preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` em `supabase-config.js`. Use somente a chave pública anon; nunca coloque uma `service_role` no navegador.
4. No painel, abra **SQL Editor → New query**, cole todo o conteúdo de `schema.sql` e clique em **Run**.
5. Em **Authentication → Providers → Email**, habilite e configure a confirmação de e-mail conforme desejar.

## 🚀 Como Executar Localmente

1. Clone este repositório e acesse a pasta:
   ```bash
   git clone [https://github.com/Leooszz29/carteira-vacinacao-pet.git](https://github.com/Leooszz29/carteira-vacinacao-pet.git)
   cd carteira-vacinacao-pet
   ```
2. Sirva os arquivos por HTTP(S) (por exemplo, com a extensão **Live Server** no VS Code) e abra a URL local no navegador. Evite abrir `index.html` como `file://`, pois a autenticação e as chamadas ao Supabase precisam de uma origem servida.
3. O Service Worker funciona em HTTPS ou `localhost`. No GitHub Pages, mantenha `sw.js` e os ativos na raiz do mesmo subcaminho da aplicação. Ao publicar uma nova versão dos ativos, incremente `CACHE_NAME` em `sw.js`; a aplicação oferecerá a atualização sem recarregar até a pessoa escolher **Recarregar**.

---

## 👤 Autor

Desenvolvido por **Leonardo Pacheco**.