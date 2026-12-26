# 👑 Focus Rei

Planejador financeiro pessoal, leve e **offline-first** (funciona sem internet), feito em HTML, CSS e JavaScript puro — sem frameworks e sem dependências.

## ✨ Funcionalidades

- 💸 **Gastos e receitas** com categorias, edição, filtros, saldo e data/hora
- 📊 **Gráfico por categoria** (barras em CSS puro)
- 📈 **Relatórios mensais** com comparação ao mês anterior, gráfico de 6 meses e exportação CSV
- 📈 **Regras de orçamento** (50-30-20, 70-20-10, entre outras)
- 🧮 **Simulador de investimentos** (juros compostos, IR regressivo)
- 📚 Curadoria de livros de educação financeira
- 🎯 **Metas financeiras** com aportes e barra de progresso
- 📅 **Contas a pagar** com agendamento mensal e registro automático do gasto
- 🎨 **Temas** claro, escuro e oceano
- ☁️ **Conta e nuvem** (Supabase) com backup e sincronização de gastos, metas e contas entre dispositivos
- 💾 **Backup e restauração** em JSON (exportar, importar, limpar dados)
- 👑 Modo Premium (códigos de ativação)

## 🎨 Marca

Identidade visual completa em [`marca/identidade.html`](marca/identidade.html): coroa geométrica (reino + gráfico ascendente), paleta azul-noite `#0A0E14` + ouro `#F0C45A`, tipografia Fraunces (display) e Inter (interface).

## 🛠 Tecnologias

- HTML5 semântico
- CSS3 (glassmorphism, responsivo, sem bibliotecas)
- JavaScript (ES6+) vanilla
- `localStorage` para persistência local

## ▶️ Como rodar

Não precisa de instalação: abra o `index.html` no navegador.

Ou sirva localmente:

```bash
python -m http.server 8000
# abra http://localhost:8000
```

## 🔐 Privacidade e dados

Todos os dados ficam **no seu navegador** (`localStorage`). Nada é enviado para servidores.
Use a aba **⚙️ Ajustes** para exportar um backup `.json` antes de limpar o navegador ou trocar de dispositivo.

## 🗺 Roadmap

- [x] Backup e restauração local
- [x] Gráfico de gastos por categoria
- [x] Login e backup na nuvem (Supabase)
- [x] PWA (instalável no celular)

## ☁️ Supabase (banco de dados)

Ordem de aplicação no SQL Editor:

1. `supabase/schema.sql` (instalações novas) ou, em projetos existentes:
2. `supabase/migracao-v1.6.sql` (receitas + sync de contas)
3. `supabase/migracao-licencas.sql` (licenças premium validadas no servidor)

## 🧪 Testes

```bash
node testes/unitarios.js
```

Cobre o parser de valores pt-BR, a normalização de gastos/metas e a validação de backups.

## 📄 Licença

MIT — veja [LICENSE](LICENSE).
