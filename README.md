# 👑 Focus Rei

Planejador financeiro pessoal, leve e **offline-first** (funciona sem internet), feito em HTML, CSS e JavaScript puro — sem frameworks e sem dependências.

## ✨ Funcionalidades

- 💸 **Controle de gastos** com categorias, data/hora e total em tempo real
- 📊 **Gráfico por categoria** (barras em CSS puro)
- 📈 **Regras de orçamento** (50-30-20, 70-20-10, entre outras)
- 🧮 **Simulador de investimentos** (juros compostos, IR regressivo)
- 📚 Curadoria de livros de educação financeira
- 🎯 **Metas financeiras** com aportes e barra de progresso
- 🎨 **Temas** claro, escuro e oceano
- 💾 **Backup e restauração** em JSON (exportar, importar, limpar dados)
- 👑 Modo Premium (códigos de ativação)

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
- [ ] Login e backup na nuvem (Supabase)
- [ ] PWA (instalável no celular)

## 📄 Licença

MIT — veja [LICENSE](LICENSE).
